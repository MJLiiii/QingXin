/* 页面里的玻璃控件：阅读工具栏、分段标签（滑动玻璃透镜）、分页胶囊、吸顶搜索框、首页两张卡。
   内容片段（诗卡、原文、注释、散文）仍由 glass-templates.js / templates.js / pages.js 的纯函数产出 HTML，
   这里只负责结构与玻璃。各钩子（#pager、#pager-input[data-route]、#search-input、data-action、
   .entry[data-section]、.notes__row）与 pages.js / reader.js / router.js 的约定保持不变。 */
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'

import { GlassButton, GlassButtonGroup, GlassButtonGroupItem, GlassCard, GlassLens } from '@/components/liquid-glass'

import { fmt } from '../lib/glass-templates.js'
import { rememberTab } from '../lib/glass-ui.js'
import { writePrefs } from '../lib/reader.js'
import { navHref } from '../lib/templates.js'
import { hrefFor } from '../lib/utils.js'
import { FirstIcon, LastIcon, NextIcon, PrevIcon, SearchIcon } from './icons'
import { html } from './mount'

/** 悬浮在内容卡片上的玻璃：比页眉略透，磨砂轻一些。 */
const FLOAT = { tint: 0.74, blur: 5 }

// ---------- 阅读工具栏 ----------

export function ReaderTools({ vertical }: { vertical: boolean }) {
  return (
    <div className="tools-dock">
      <span className="reader-tools__status" role="status" aria-live="polite" />
      <GlassButtonGroup aria-label="阅读工具" className="reader-tools" material="clear" tint={FLOAT.tint}>
        <GlassButtonGroupItem className="reader-tools__btn" data-action="copy">复制</GlassButtonGroupItem>
        <GlassButtonGroupItem className="reader-tools__btn" data-action="share">分享</GlassButtonGroupItem>
        {vertical && (
          <GlassButtonGroupItem className="reader-tools__btn" data-action="vertical" aria-pressed="false">竖排</GlassButtonGroupItem>
        )}
        <GlassButtonGroupItem className="reader-tools__btn" data-action="scale-down" aria-label="缩小字号">A−</GlassButtonGroupItem>
        <GlassButtonGroupItem className="reader-tools__btn" data-action="scale-up" aria-label="放大字号">A+</GlassButtonGroupItem>
      </GlassButtonGroup>
    </div>
  )
}

// ---------- 分段标签：注释 / 译文 / 赏析 / 创作背景 ----------

export type Section = { key: string; label: ReactNode; html: string; empty: boolean }

function isStuck(el: Element) {
  const top = parseFloat(window.getComputedStyle(el).top)
  return !isNaN(top) && el.getBoundingClientRect().top <= top + 1
}

/**
 * role=tablist/tab/tabpanel，roving tabindex，←/→/Home/End；选中项由滑动的玻璃透镜（GlassLens）标出。
 * 面板保留 class="tab-panel entry" data-section，隐藏的面板仍在 DOM 里（注释浮层按 .notes__row 取词）。
 * 读者点选写 prefs.tab 并记在本历史项上；「查看全部注释」（reader.js 派发 qx:expand-notes）只切换、不写偏好。
 */
export function PoemTabs({ sections, initial }: { sections: Section[]; initial: string }) {
  const [selected, setSelected] = useState(initial)
  const listRef = useRef<HTMLDivElement>(null)
  const groupRef = useRef<HTMLDivElement>(null)
  const reveal = useRef(false)
  const focus = useRef(false)

  function choose(key: string, opts: { remember?: boolean; reveal?: boolean; focus?: boolean } = {}) {
    if (opts.remember) {
      writePrefs({ tab: key })
      rememberTab(key)
    }
    reveal.current = !!opts.reveal
    focus.current = !!opts.focus
    setSelected(key)
  }

  // 切换之后：键盘切换把焦点移到新标签；标签栏已吸顶时把新面板滚到它下面。
  useEffect(() => {
    const list = listRef.current
    if (!list) return
    if (focus.current) {
      list.querySelector<HTMLElement>(`[data-tab="${selected}"]`)?.focus()
      focus.current = false
    }
    if (reveal.current) {
      reveal.current = false
      if (isStuck(list)) document.getElementById('poem-panel-' + selected)?.scrollIntoView({ block: 'start' })
    }
  }, [selected])

  // reader.js 的「查看全部注释」：切到注释栏（不写偏好），焦点移到面板。
  useEffect(() => {
    const group = groupRef.current
    if (!group) return
    const onExpand = (e: Event) => {
      const panel = e.target
      if (!(panel instanceof HTMLElement) || !panel.dataset.section) return
      flushSelect(panel.dataset.section)
      panel.focus({ preventScroll: true })
    }
    // reader.js 紧接着 scrollIntoView：面板须在事件返回前就显示出来。
    const flushSelect = (key: string) => {
      setSelected(key)
      const target = document.getElementById('poem-panel-' + key)
      group.querySelectorAll<HTMLElement>('.tab-panel').forEach((p) => {
        p.hidden = p !== target
      })
    }
    group.addEventListener('qx:expand-notes', onExpand)
    return () => group.removeEventListener('qx:expand-notes', onExpand)
  }, [])

  function onKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.altKey || e.ctrlKey || e.metaKey) return // 浏览器快捷键（前进 / 后退等）
    const keys = sections.map((s) => s.key)
    const i = keys.indexOf(selected)
    let next: string | null = null
    if (e.key === 'ArrowRight') next = keys[(i + 1) % keys.length]
    else if (e.key === 'ArrowLeft') next = keys[(i - 1 + keys.length) % keys.length]
    else if (e.key === 'Home') next = keys[0]
    else if (e.key === 'End') next = keys[keys.length - 1]
    if (!next) return
    e.preventDefault()
    choose(next, { remember: true, reveal: true, focus: true })
  }

  return (
    <div className="tab-group" ref={groupRef}>
      <GlassCard className="tabs rounded-full" tint={FLOAT.tint} blur={FLOAT.blur}>
        <div className="tabs__list" role="tablist" aria-label="注解" ref={listRef} onKeyDown={onKeyDown}>
          <GlassLens value={selected} />
          {sections.map((s) => {
            const on = s.key === selected
            return (
              <button
                key={s.key}
                type="button"
                role="tab"
                className={'tabs__tab' + (s.empty ? ' tabs__tab--empty' : '')}
                id={'poem-tab-' + s.key}
                data-tab={s.key}
                aria-controls={'poem-panel-' + s.key}
                aria-selected={on}
                tabIndex={on ? 0 : -1}
                onClick={() => choose(s.key, { remember: true, reveal: true })}
              >
                {on && <span data-glass-highlight="" className="tabs__highlight" />}
                <span className="tabs__label">{s.label}</span>
                {s.empty && <span className="sr-only">（未收录）</span>}
              </button>
            )
          })}
        </div>
      </GlassCard>
      {sections.map((s) => (
        <section
          key={s.key}
          className="tab-panel entry"
          role="tabpanel"
          id={'poem-panel-' + s.key}
          aria-labelledby={'poem-tab-' + s.key}
          data-section={s.key}
          tabIndex={0}
          hidden={s.key !== selected}
          dangerouslySetInnerHTML={html(s.html)}
        />
      ))}
    </div>
  )
}

// ---------- 分页胶囊 ----------

function PagerLink({ route, target, on, edge, label, children }: {
  route: string; target: number; on: boolean; edge?: boolean; label: string; children: ReactNode
}) {
  const cls = 'pager__btn' + (edge ? ' pager__btn--edge' : '')
  if (!on) return <span className={cls + ' pager__btn--off'} aria-hidden="true">{children}</span>
  const path = route + '/' + target
  return (
    <a className={cls} href={navHref(path)} data-nav={path} aria-label={label}>
      {children}
    </a>
  )
}

/** 保留 pages.js wirePager 依赖的 #pager / #pager-input[data-route][max] / #pager-go；搜索时 wireLiveSearch 设 #pager.hidden。 */
export function Pager({ route, page, pages }: { route: string; page: number; pages: number }) {
  return (
    <GlassCard role="navigation" aria-label="分页" id="pager" className="pager rounded-full" tint={FLOAT.tint} blur={FLOAT.blur}>
      <PagerLink route={route} target={0} on={page > 0} edge label="第一页"><FirstIcon /></PagerLink>
      <PagerLink route={route} target={page - 1} on={page > 0} label="上一页"><PrevIcon /></PagerLink>
      <span className="pager__jump">
        <input
          className="pager__input"
          id="pager-input"
          type="number"
          inputMode="numeric"
          min={1}
          max={pages}
          defaultValue={page + 1}
          data-route={route}
          aria-label={`页码（共 ${pages} 页）`}
        />
        <span className="pager__total latin" aria-hidden="true">/ {fmt(pages)}</span>
        <button className="pager__go" id="pager-go" type="button">跳转</button>
      </span>
      <PagerLink route={route} target={page + 1} on={page < pages - 1} label="下一页"><NextIcon /></PagerLink>
      <PagerLink route={route} target={pages - 1} on={page < pages - 1} edge label="最后一页"><LastIcon /></PagerLink>
    </GlassCard>
  )
}

// ---------- 吸顶搜索框（诗集 / 诗人） ----------

/** 与 templates.js searchBoxHTML() 同一套 id / aria 约定；输入事件由 pages.js wireLiveSearch 原生绑定。 */
export function SearchBox({ id = 'search-input', placeholder = '搜索标题、作者或名句…', aria = '搜索诗词', controls = 'list-rows' }: {
  id?: string; placeholder?: string; aria?: string; controls?: string
}) {
  const statusId = id + '-status'
  return (
    <>
      <GlassCard role="search" aria-label={aria} className="search rounded-full" tint={FLOAT.tint} blur={FLOAT.blur}>
        <input
          className="search__input"
          id={id}
          type="search"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          enterKeyHint="search"
          placeholder={placeholder}
          aria-label={aria}
          aria-controls={controls}
          aria-describedby={statusId}
        />
      </GlassCard>
      <div className="search__status" id={statusId} role="status" aria-live="polite" aria-atomic="true" />
    </>
  )
}

// ---------- 首页 ----------

export type Hero = {
  id: string
  title: string
  author: string
  dynasty: string
  kindLabel: string
  lines: string[]
  heroChars: number
  seal: string
  daily: boolean
  date: string
  weather: string | null
}

/** 今日一诗：一张大玻璃卡（边缘折射背后的流光），两个玻璃按钮。「换一首」是 [data-action="shuffle"]，由 router 处理。 */
export function HeroCard({ hero }: { hero: Hero }) {
  return (
    <GlassCard
      className="gcard hero-card rounded-[var(--r-xl)]"
      tint={0.62}
      blur={6}
      role="article"
      aria-labelledby="home-hero-title"
    >
      <div className="hero-card__top">
        <span className="hero-card__chips">
          <span className="chip chip--accent">{(hero.daily ? '今日一' : '随机一') + hero.kindLabel}</span>
          {hero.weather && <span className="chip" dangerouslySetInnerHTML={html(hero.weather)} />}
        </span>
        {hero.daily && <span className="hero-card__date latin">{hero.date}</span>}
      </div>
      <h1 className="hero-card__lines" id="home-hero-title" style={{ ['--hero-chars' as string]: hero.heroChars }}>
        {hero.lines.map((line, i) => (
          <span className="hero-card__line" key={i}>{line}</span>
        ))}
      </h1>
      <div className="hero-card__foot">
        <p className="hero-card__meta">
          <span className="hero-card__title">《{hero.title}》</span>
          <span className="hero-card__by">{hero.author}〔{hero.dynasty}〕</span>
        </p>
        <div className="hero-card__actions">
          <GlassButton asChild material="tinted" size="lg" className="btn btn--primary">
            <a href={navHref('poem/' + hero.id)} data-nav={'poem/' + hero.id}>品读全文</a>
          </GlassButton>
          <GlassButton size="lg" tint={0.4} className="btn btn--secondary" data-action="shuffle">换一首</GlassButton>
        </div>
      </div>
      <span className="hero-card__seal" aria-hidden="true">{hero.seal}</span>
    </GlassCard>
  )
}

/** 寻章摘句：提交由 glass-ui.js 的委托 submit 接管（输入法确认的回车不算），跳到 #/list?q=…。 */
export function FindCard({ hints }: { hints: string[] }) {
  return (
    <section className="gcard find-tile" aria-labelledby="home-find-h">
      <div className="card-head"><h2 className="card-head__title" id="home-find-h">寻章摘句</h2></div>
      <form className="find" role="search" aria-label="搜索诗词" data-find="">
        <span className="find__icon" aria-hidden="true"><SearchIcon /></span>
        <input
          className="find__input"
          id="home-find"
          name="q"
          type="search"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          enterKeyHint="search"
          placeholder="标题、作者或名句"
          aria-label="搜索诗词"
        />
        <GlassButton type="submit" material="tinted" size="md" className="btn btn--primary find__go">搜索</GlassButton>
      </form>
      {hints.length > 0 && (
        <p className="find__hints">
          <span className="find__hint-label">试试</span>
          {hints.map((word) => (
            <a key={word} className="chip chip--link" href={hrefFor('list', { q: word })}>{word}</a>
          ))}
        </p>
      )}
    </section>
  )
}
