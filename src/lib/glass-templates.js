/* 页面里的内容片段（纯函数，node 可测）：诗卡、诗人卡、元信息、大标题、错误卡、散文段落。
   悬浮的玻璃控件（分页、分段标签、阅读工具栏、首页卡片）是 React 组件，见 src/app/parts.tsx。
   转义与路由链接来自 utils.js，navHref / displaySize / 命中高亮来自 templates.js；
   钩子（data-nav 等）与 router / reader 约定一致。 */
import { displaySize, highlighted, navHref } from './templates.js';
import { esc } from './utils.js';

// 印章头像取名字的第一个字（码点）：数据里的 seal 字段对扩展区汉字只存了半个代理对。
export function sealOf(name) {
  var chars = Array.from(String(name == null ? '' : name).trim());
  return chars.length ? chars[0] : '·';
}

// 印章纯装饰（aria-hidden）；朝代另有文字，底色只是附加线索。
export function seal(name, dynasty, size) {
  var era = dynasty === '唐' ? ' seal--tang' : dynasty === '宋' ? ' seal--song' : '';
  return '<span class="seal' + era + (size ? ' seal--' + size : '') + '" aria-hidden="true">'
    + esc(sealOf(name)) + '</span>';
}

export function fmt(n) {
  var v = Number(n);
  return Number.isFinite(v) ? v.toLocaleString('en-US') : '';
}

function kindOfId(id) {
  return String(id || '').charAt(0) === 'c' ? '词' : '诗';
}

function link(nav, cls, inner, extra) {
  return '<a class="' + cls + '" href="' + navHref(nav) + '" data-nav="' + esc(nav) + '"' + (extra || '') + '>'
    + inner + '</a>';
}

// 诗卡：标题 / 摘句 / 作者·朝代 + 体裁。o 的各字段是已转义的 HTML。
function card(nav, o) {
  return link(nav, 'pcard' + (o.mod ? ' pcard--' + o.mod : ''),
    '<span class="pcard__title">' + o.title + '</span>'
    + (o.excerpt ? '<span class="pcard__excerpt">' + o.excerpt + '</span>' : '')
    + '<span class="pcard__foot">'
    + (o.by ? '<span class="pcard__by">' + o.by + '</span>' : '')
    + '<span class="pcard__kind">' + o.kind + '</span>'
    + '</span>');
}

export function poemCard(e) {
  return card('poem/' + e.id, {
    title: esc(e.title),
    excerpt: e.excerpt ? esc(e.excerpt) : '',
    by: esc(e.author) + ' · ' + esc(e.dynasty),
    kind: kindOfId(e.id),
  });
}

// 搜索命中 [id, 标题, 作者, match]：按 templates.js highlighted() 的规则高亮，诗句命中时命中句作摘句。
export function hitCard(a, query) {
  var id = String(a[0] || '');
  var match = a[3] || {};
  var line = match.field === 'line' && match.line;
  return card('poem/' + id, {
    title: line ? esc(a[1]) : highlighted(a[1], query, match, 'title'),
    excerpt: line ? highlighted(match.line, query, match, 'line') : '',
    by: highlighted(a[2], query, match, 'author') + ' · ' + (id.charAt(0) === 't' ? '唐' : '宋'),
    kind: kindOfId(id),
  });
}

export function workCard(w) {
  return card('poem/' + w.id, { mod: 'work', title: esc(w.title), kind: esc(w.kind) });
}

// 诗人卡：印章 + 姓名 + 朝代·作品数。可直接用于 Array#map（第二个参数不是字符串时视为无搜索词）。
export function poetTile(a, query, match) {
  if (typeof query !== 'string') {
    query = '';
    match = null;
  }
  match = match || {};
  return link('author/' + a.slug, 'ptile',
    seal(a.name, a.dynasty)
    + '<span class="ptile__text">'
    + '<span class="ptile__name">' + (query ? highlighted(a.name, query, match, 'name') : esc(a.name)) + '</span>'
    + '<span class="ptile__meta">' + esc(a.dynasty) + ' · <span class="latin">' + fmt(a.count) + '</span> 首</span>'
    + '</span>');
}

// 元信息胶囊：dt/dd 成对，值为已转义或已构造的 HTML，空值不出。
export function metaChips(items) {
  var cells = (items || []).filter(function (item) { return item && item.value; }).map(function (item) {
    return '<div class="fact"><dt class="fact__label">' + esc(item.label) + '</dt>'
      + '<dd class="fact__value">' + item.value + '</dd></div>';
  });
  return cells.length ? '<dl class="facts">' + cells.join('') + '</dl>' : '';
}

// 大标题：--chars（码点数）供需要按字数缩放的位置使用（如资料卡姓名）。
export function pageTitle(text, cls) {
  return '<h1 class="' + cls + ' display" data-size="' + displaySize(text) + '"'
    + ' style="--chars:' + Array.from(String(text == null ? '' : text)).length + '">' + esc(text) + '</h1>';
}

// 未找到 / 出错：标题 + 去处。actions: [{ nav, label, primary }]
export function errorCard(message, actions) {
  return '<section class="section section--top"><div class="prose error-card">'
    + '<h1 class="error-card__title">' + esc(message) + '</h1>'
    + ((actions && actions.length)
      ? '<p class="error-card__actions">' + actions.map(function (a) {
        return link(a.nav, 'btn ' + (a.primary ? 'btn--primary' : 'btn--chip'), esc(a.label));
      }).join('') + '</p>'
      : '')
    + '</div></section>';
}

export function proseBody(paras, faintFirst) {
  if (!paras || !paras.length) return '<div class="prose"><p class="prose--faint">尚未收录，敬请期待。</p></div>';
  return '<div class="prose">' + paras.map(function (p, i) {
    return '<p' + (faintFirst && i === 0 ? ' class="prose--faint"' : '') + '>' + esc(p) + '</p>';
  }).join('') + '</div>';
}

// 标签初选：记住的那栏有内容就用它，否则第一个有内容的栏，全空时第一栏。
export function pickTab(sections, remembered) {
  var filled = sections.filter(function (s) { return !s.empty; }).map(function (s) { return s.key; });
  if (filled.indexOf(remembered) >= 0) return remembered;
  return filled.length ? filled[0] : sections[0].key;
}
