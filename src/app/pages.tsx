/* 六个页面的渲染器，签名不变：(param, ctx)，由 router.js 调用（缓存、过期渲染、滚动、标题都在 router）。
   每个渲染器取齐数据、检查 ctx.isCurrent()，再用 mount() 把 React 树同步挂进 #page-<name>。
   首页今日一诗（按当地天气选，见 weather.js）+ 搜索、诗集 / 诗人卡片网格、诗文页左栏钉住 + 右栏分段标签、
   作者页资料卡、关于页卡片网格。内容片段沿用 glass-templates.js 等纯函数（node 测试钉住其标记）。 */
import { Fragment, type ReactNode } from 'react'

import { LIST_PAGE_SIZE, fetchJSON, loadAuthor, loadPoem } from '../lib/data.js'
import {
  errorCard, fmt, hitCard, metaChips, pickTab, poemCard, poetTile, proseBody, seal, sealOf, workCard,
} from '../lib/glass-templates.js'
import { initPin, rememberTab } from '../lib/glass-ui.js'
import {
  aiNotice, loadPoemData, notesHTML, pickFeatured, poemParts, weatherPool, wireLiveSearch, wirePager, wireSearch,
} from '../lib/pages.js'
import { readPrefs, setCurrentPoem, syncControls } from '../lib/reader.js'
import { SEARCH_LIMIT, searchAuthorIndex } from '../lib/search-core.js'
import { displaySize, emptyState, heroLines, navHref } from '../lib/templates.js'
import { esc, localDateKey, pad4 } from '../lib/utils.js'
import { currentWeather, weatherHTML } from '../lib/weather.js'
import { ArrowIcon } from './icons'
import { html, mount, pageHost } from './mount'
import { FindCard, HeroCard, Pager, PoemTabs, ReaderTools, SearchBox, type Section } from './parts'

type Ctx = {
  go: (path: string, query?: Record<string, string> | null) => void
  replace: (path: string, query?: Record<string, string> | null) => void
  query: Record<string, string>
  rest: string[]
  shuffle: boolean
  isCurrent: () => boolean
  noCache: () => void
  setTitle: (...parts: string[]) => void
}

type Entry = { id: string; title: string; author: string; dynasty: string; kind?: string; excerpt?: string }
type Poet = { slug: string; name: string; dynasty: string; count: number }

const DISPLAY = LIST_PAGE_SIZE // 诗集 / 诗人每页条数（与 data.js preloadListPage 共用）
const HINTS = ['明月', '春风', '李白', '江南']

// 统计类数据只是点缀：加载失败时不拖垮页面，但这次渲染不缓存，返回时重试。
function soft<T>(promise: Promise<T>, ctx: Ctx): Promise<T | null> {
  return promise.catch(() => {
    ctx.noCache()
    return null
  })
}

// 搜索框的防抖回调可能在读者离开本页之后才触发：只在仍停留在该路由时改写地址栏。
function onRoute(name: string) {
  const re = new RegExp('^#/?' + name + '(?:[/?]|$)')
  return () => re.test(window.location.hash)
}

function Latin({ n }: { n: number }) {
  return <span className="latin">{fmt(n)}</span>
}

/** 大标题：与 glass-templates.js pageTitle() 同一标记（字号档 data-size、码点数 --chars）。 */
function PageTitle({ text, className }: { text: string; className: string }) {
  return (
    <h1 className={className + ' display'} data-size={displaySize(text)} style={{ ['--chars' as string]: Array.from(String(text ?? '')).length }}>
      {text}
    </h1>
  )
}

function PageHead({ title, facts }: { title: string; facts: ReactNode[] }) {
  return (
    <header className="gpage-head">
      <PageTitle text={title} className="gpage-head__title" />
      <p className="gpage-head__facts">
        {facts.map((fact, i) => (
          <Fragment key={i}>
            {i > 0 && <span className="gpage-head__dot" aria-hidden="true">·</span>}
            <span className="gpage-head__fact">{fact}</span>
          </Fragment>
        ))}
      </p>
    </header>
  )
}

/** 一段现成的 HTML（不额外包一层元素会改变布局时，用 display: contents）。 */
function Raw({ markup }: { markup: string }) {
  return <div style={{ display: 'contents' }} dangerouslySetInnerHTML={html(markup)} />
}

// ---------- 首页 ----------

export async function renderHome(_param: string, ctx: Ctx) {
  const daily = !ctx.shuffle
  const [entries, wx] = await Promise.all([
    fetchJSON('data/featured.json') as Promise<Entry[]>,
    daily ? currentWeather() : null,
  ])
  // 拿到天气就从应景的子池里选；子池取不到（weather.json 缺失、标签太冷门）则照旧按日期选，也不显示天气。
  const sub = wx && weatherPool(entries, await fetchJSON('data/weather.json').catch(() => null), wx.tags)
  const hero: Entry = (sub ? pickFeatured(sub.pool, true, sub.tag) : pickFeatured(entries, daily)).hero
  const heroPoem = await loadPoem(hero.id)
  if (!ctx.isCurrent()) return

  let lines: string[] = heroLines((heroPoem && heroPoem.paragraphs) || [])
  if (!lines.length) lines = [hero.excerpt || hero.title]
  // 大字字号按最长一行的字数铺满卡片（glass.css .hero-card__lines）。
  const heroChars = Math.max(4, ...lines.map((line) => Array.from(line).length))

  mount(pageHost('home'), (
    <div className="gpage home">
      <div className="home-stack">
        <HeroCard
          hero={{
            id: hero.id,
            title: (heroPoem && heroPoem.rhythmic) || hero.title,
            author: hero.author,
            dynasty: hero.dynasty,
            kindLabel: hero.kind === 'ci' ? '词' : '诗',
            lines,
            heroChars,
            seal: sealOf(hero.author),
            daily,
            date: localDateKey().replace(/-/g, '.'),
            weather: sub ? weatherHTML(wx) : null,
          }}
        />
        <FindCard hints={HINTS} />
      </div>
    </div>
  ))
  // 「换一首」重建了卡片：焦点落回新的「换一首」，键盘读者不必从头找起。
  if (ctx.shuffle && document.activeElement === document.body) {
    document.querySelector<HTMLElement>('#page-home [data-action="shuffle"]')?.focus({ preventScroll: true })
  }
}

// ---------- 诗集 ----------

export async function renderList(param: string, ctx: Ctx) {
  let dp = parseInt(param || '0', 10) || 0
  const manifest = await fetchJSON('data/manifest.json')
  const perFile = manifest.pageSize / DISPLAY
  const totalPages = Math.ceil(manifest.total / DISPLAY)
  if (dp < 0) dp = 0
  if (dp > totalPages - 1) dp = totalPages - 1
  const file = Math.floor(dp / perFile)
  const entries: Entry[] = await fetchJSON('data/index/page-' + pad4(file) + '.json')
  if (!ctx.isCurrent()) return
  const start = (dp % perFile) * DISPLAY
  const slice = entries.slice(start, start + DISPLAY)

  ctx.setTitle('诗集', '第 ' + (dp + 1) + ' 页')
  const host = pageHost('list')
  mount(host, (
    <div className="gpage gpage--browse">
      <PageHead title="诗集" facts={[
        <><Latin n={manifest.total} /> 首</>,
        <>第 <Latin n={dp + 1} /> / <Latin n={totalPages} /> 页</>,
      ]} />
      <SearchBox />
      <div id="list-rows" className="card-grid card-grid--poems" dangerouslySetInnerHTML={html(slice.map(poemCard).join(''))} />
      <Pager route="list" page={dp} pages={totalPages} />
    </div>
  ))

  const stillHere = onRoute('list')
  const search = wireSearch(host, slice, (q: string) => {
    if (stillHere()) ctx.replace('list/' + dp, q ? { q } : null)
  }, { entry: poemCard, hit: hitCard })
  wirePager(host, ctx.go)
  if (search && ctx.query.q) search.start(ctx.query.q)
}

// ---------- 诗人 ----------

export async function renderAuthors(param: string, ctx: Ctx) {
  let page = parseInt(param || '0', 10) || 0
  const idx: Poet[] = await fetchJSON('data/authors-index.json')
  if (!ctx.isCurrent()) return
  const totalPages = Math.ceil(idx.length / DISPLAY)
  if (page < 0) page = 0
  if (page > totalPages - 1) page = totalPages - 1
  const slice = idx.slice(page * DISPLAY, page * DISPLAY + DISPLAY)

  ctx.setTitle('诗人', '第 ' + (page + 1) + ' 页')
  const host = pageHost('authors')
  mount(host, (
    <div className="gpage gpage--browse">
      <PageHead title="诗人" facts={[
        <><Latin n={idx.length} /> 位</>,
        <>第 <Latin n={page + 1} /> / <Latin n={totalPages} /> 页</>,
      ]} />
      <SearchBox id="author-search" placeholder="搜索诗人姓名或近似关键词…" aria="搜索诗人" controls="authors-rows" />
      <div id="authors-rows" className="card-grid card-grid--poets" dangerouslySetInnerHTML={html(slice.map((a) => poetTile(a)).join(''))} />
      <Pager route="authors" page={page} pages={totalPages} />
    </div>
  ))

  const stillHere = onRoute('authors')
  const search = wireLiveSearch({
    host,
    inputSel: '#author-search',
    rowsSel: '#authors-rows',
    onQuery: (q: string) => {
      if (stillHere()) ctx.replace('authors/' + page, q ? { q } : null)
    },
    restore: () => slice.map((a) => poetTile(a)).join(''),
    match: async (q: string) => {
      const result = searchAuthorIndex(idx, q, SEARCH_LIMIT)
      const hits: Poet[] = result.hits || []
      const matches = result.matches || []
      return {
        html: hits.length
          ? hits.map((author, k) => poetTile(author, q, matches[k])).join('')
          : emptyState('请缩短关键词，或检查是否有错字。', '没有找到相近的诗人'),
        count: hits.length,
        total: Number.isFinite(result.total) ? result.total : hits.length,
      }
    },
    errorTitle: '诗人搜索暂不可用',
  })
  wirePager(host, ctx.go)
  if (search && ctx.query.q) search.start(ctx.query.q)
}

// ---------- 诗文页 ----------

export async function renderPoem(id: string, ctx: Ctx) {
  const data = await loadPoemData(id)
  if (!ctx.isCurrent()) return
  const poem = data.poem
  const host = pageHost('poem')
  if (!poem) {
    ctx.setTitle('未找到这首诗')
    mount(host, <Raw markup={errorCard('未找到这首诗。', [
      { nav: 'list', label: '浏览诗集', primary: true },
      { nav: 'home', label: '回到首页' },
    ])} />)
    initPin(host)
    return
  }
  if (data.degraded) ctx.noCache()
  const ann = data.ann
  const author = data.author
  const parts = poemParts(poem, ann)

  const isCi = poem.kind === 'ci'
  const titleText = isCi ? (poem.rhythmic || poem.title) : poem.title
  const sub = isCi ? (poem.title.split('·')[1] || '') : ''
  const authorPath = 'author/' + poem.authorSlug
  // 最长一句的字数：原文字号按它铺满原文卡（glass.css .original__stanza），放不下再在标点后折行。
  const lineChars = Math.min(32, Math.max(5, ...parts.paragraphs.map((line: string) => Array.from(String(line)).length)))

  // 右栏：注释 / 译文 / 赏析 / 创作背景 分段标签，记住上次选的栏（有内容时）。
  const trans: string[] = (ann.prefaceTranslation ? [ann.prefaceTranslation] : []).concat(ann.translation || [])
  const appreciation: string[] = ann.appreciation || []
  const background: string[] = ann.background || []
  const sections: Section[] = [
    { key: 'notes', label: '注释', html: notesHTML(parts.notes), empty: !parts.hasNotes },
    { key: 'translation', label: '译文', html: proseBody(trans, !!ann.prefaceTranslation), empty: !trans.length },
    { key: 'appreciation', label: '赏析', html: proseBody(appreciation), empty: !appreciation.length },
    { key: 'background', label: <><span className="tabs__trim">创作</span>背景</>, html: proseBody(background), empty: !background.length },
  ]
  // 同一历史项（前进 / 后退重建）沿用当时选的栏，滚动位置才对得上；新打开的诗用记住的偏好。
  const state = window.history.state || {}
  const selected: string = pickTab(sections, state.qxTab || readPrefs().tab)
  const ai = aiNotice(ann)
  const others: { id: string; title: string; kind: string }[] = ((author && author.works) || [])
    .filter((w: { id: string }) => w.id !== poem.id)
    .slice(0, 4)

  ctx.setTitle('《' + poem.title + '》' + poem.author)
  mount(host, (
    <div className={'gpage poem-layout' + (parts.longPoem ? ' poem-layout--long' : '')}>
      {/* 左栏：标题 + 元信息 + 工具胶囊 + 原文；超长篇不钉住（改为单栏）。 */}
      <div className="poem-aside" data-pin={parts.longPoem ? undefined : ''}>
        <header className="poem-head">
          <PageTitle text={titleText} className="poem-head__title" />
          {sub && <p className="poem-head__sub">{sub}</p>}
          <Raw markup={metaChips([
            { label: '作者', value: `<a class="author-link" href="${navHref(authorPath)}" data-nav="${esc(authorPath)}">${esc(poem.author)}</a>` },
            { label: '朝代', value: esc(poem.dynasty) },
            { label: '体裁', value: isCi ? ('词 · ' + esc(poem.rhythmic || '')) : '诗' },
            { label: '编号', value: '<span class="latin">' + esc(poem.id) + '</span>' },
          ])} />
        </header>
        <ReaderTools vertical={!parts.longPoem} />
        <section className="gcard original-card" aria-labelledby="poem-orig-h" style={{ ['--line-chars' as string]: lineChars }}>
          <h2 className="card-label" id="poem-orig-h">原文</h2>
          <Raw markup={parts.original} />
        </section>
      </div>
      <div className="poem-main">
        {ai && <div className="ai-note" dangerouslySetInnerHTML={html(ai)} />}
        <PoemTabs sections={sections} initial={selected} />
        <section className="gcard author-card" aria-labelledby="poem-author-h">
          <h2 className="card-label" id="poem-author-h">关于作者</h2>
          <a className="author-card__link" href={navHref(authorPath)} data-nav={authorPath}>
            <Raw markup={seal(poem.author, poem.dynasty, 'md')} />
            <span className="author-card__text">
              <span className="author-card__name">{poem.author}</span>
              {author && author.style && <span className="author-card__style">{author.style}</span>}
            </span>
            <span className="author-card__go" aria-hidden="true"><ArrowIcon /></span>
          </a>
          {others.length > 0 && (
            <div className="card-grid card-grid--works" dangerouslySetInnerHTML={html(others.map(workCard).join(''))} />
          )}
        </section>
      </div>
    </div>
  ))
  setCurrentPoem({
    id: poem.id,
    title: poem.title,
    author: poem.author,
    dynasty: poem.dynasty,
    lines: parts.paragraphs.filter((line: string) => String(line).trim() !== ''),
  })
  syncControls()
  initPin(host)
  rememberTab(selected)
}

// ---------- 作者页 ----------

export async function renderAuthor(slug: string, ctx: Ctx) {
  const [a, index] = await Promise.all([loadAuthor(slug), soft(fetchJSON('data/authors-index.json') as Promise<Poet[]>, ctx)])
  if (!ctx.isCurrent()) return
  const host = pageHost('author')
  if (!a) {
    ctx.setTitle('未找到这位作者')
    mount(host, <Raw markup={errorCard('未找到这位作者。', [
      { nav: 'authors', label: '浏览诗人', primary: true },
      { nav: 'home', label: '回到首页' },
    ])} />)
    initPin(host)
    return
  }
  const works: { id: string; title: string; kind: string }[] = a.works || []
  // 作者记录只带前 50 首代表作；总数取诗人索引（加载失败时退回代表作数，满 50 标「+」）。
  const entry = (index || []).find((e) => e.slug === a.slug)
  const total = entry ? entry.count : works.length
  const totalText = total
    ? '<span class="latin">' + fmt(total) + '</span>' + (entry || works.length < 50 ? '' : '+') + ' 首'
    : ''

  ctx.setTitle(a.name, '诗人')
  mount(host, (
    <div className="gpage author-layout">
      <div className="author-aside" data-pin="">
        <section className="gcard profile-card">
          <Raw markup={seal(a.name, a.dynasty, 'lg')} />
          <div className="profile-card__id">
            <PageTitle text={a.name} className="profile-card__name" />
            {a.style && <p className="profile-card__style">{a.style}</p>}
          </div>
          <Raw markup={metaChips([
            { label: '朝代', value: esc(a.dynasty) },
            { label: '籍贯', value: a.origin ? esc(a.origin) : '' },
            { label: '生卒', value: a.life ? '<span class="latin">' + esc(a.life) + '</span>' : '' },
            { label: '作品', value: totalText },
          ])} />
        </section>
      </div>
      <div className="author-main">
        <section className="gcard bio-card" aria-labelledby="author-bio-h">
          <h2 className="card-label" id="author-bio-h">生平</h2>
          <Raw markup={proseBody(a.bio)} />
        </section>
        <section className="author-works" aria-labelledby="author-works-h">
          <div className="gpage-bar">
            <h2 className="gpage-bar__title" id="author-works-h">代表作品</h2>
            {works.length > 0 && <span className="chip"><Latin n={works.length} /> 首</span>}
          </div>
          <div
            className="card-grid card-grid--works"
            dangerouslySetInnerHTML={html(works.length ? works.map(workCard).join('') : emptyState('敬请期待。', '暂无作品'))}
          />
        </section>
      </div>
    </div>
  ))
  initPin(host)
}

// ---------- 关于 ----------

export async function renderAbout(_param: string, ctx: Ctx) {
  const [about, manifest] = await Promise.all([fetchJSON('data/about.json'), soft(fetchJSON('data/manifest.json'), ctx)])
  if (!ctx.isCurrent()) return
  const Prose = ({ paras }: { paras?: string[] }) => (
    <div className="prose">{(paras || []).map((p, i) => <p key={i}>{p}</p>)}</div>
  )
  const dyn: Record<string, number> | undefined = manifest && manifest.dynasties
  ctx.setTitle('关于')
  mount(pageHost('about'), (
    <div className="gpage about">
      <div className="about-grid">
        <section className="gcard about-hero">
          <PageTitle text={about.title} className="about-hero__title" />
          {about.subtitle && <p className="about-hero__sub">{about.subtitle}</p>}
          {about.lead && about.lead.length > 0 && <Prose paras={about.lead} />}
        </section>
        {(about.sections || []).map((s: { heading: string; paragraphs: string[] }, i: number) => (
          <section className="gcard about-card" aria-labelledby={'about-sec-' + i} key={i}>
            <div className="card-head"><h2 className="card-head__title" id={'about-sec-' + i}>{s.heading}</h2></div>
            <Prose paras={s.paragraphs} />
          </section>
        ))}
        {dyn && (
          <section className="gcard about-card" aria-labelledby="about-stats">
            <div className="card-head"><h2 className="card-head__title" id="about-stats">收录</h2></div>
            <dl className="figures">
              <div className="figure"><dt>诗词</dt><dd><Latin n={manifest.total} /> 首</dd></div>
              {Object.keys(dyn).map((k) => (
                <div className="figure" key={k}><dt>{k}</dt><dd><Latin n={dyn[k]} /> 首</dd></div>
              ))}
            </dl>
          </section>
        )}
      </div>
    </div>
  ))
}

export const RENDERERS = {
  home: renderHome,
  list: renderList,
  poem: renderPoem,
  author: renderAuthor,
  authors: renderAuthors,
  about: renderAbout,
}
