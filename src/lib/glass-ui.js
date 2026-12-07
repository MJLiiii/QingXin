/* 玻璃界面的交互：首页搜索、钉住的阅读栏（及其注释浮层）、页眉滚动态，以及分段标签记在历史项上的选择。
   分段标签本身（选中、键盘、「查看全部注释」）在 React 组件 src/app/parts.tsx PoemTabs 里。
   与 router.js 的委托点击并存：这里只认 form[data-find]，router 不处理它。
   另有夜读切换后的玻璃重拍（refreshGlassSoon），见下。 */
import { go } from './router.js';
import { closeGloss, repositionGloss } from './reader.js';

var PIN_QUERY = '(min-width: 1200px)';
var PIN_SLACK = 16;

var media = null;
var observer = null;
var pins = new Map(); // 页面 id → 可钉住的栏（[data-pin]）
var composing = false;
var ticking = false;
var glassTimers = [];

// 夜读切换（<html data-theme> 或系统深浅色）后，Liquid Glass 只在变化当帧重拍一次玻璃背后的页面；
// 那一帧里卡片、按钮的颜色还在过渡（--dur 0.4s），拍下的是半途的旧色，之后页面不动它就一直沿用。
// 所以等过渡走完再让每块玻璃重新测量一次（组件认的 glass-measure 事件，会重读颜色、重拍背景）。
var GLASS_SETTLE_MS = [120, 480];

function remeasureGlass() {
  document.querySelectorAll('[data-glass-host]').forEach(function (host) {
    host.dispatchEvent(new Event('glass-measure'));
  });
}

function refreshGlassSoon() {
  glassTimers.forEach(clearTimeout);
  glassTimers = GLASS_SETTLE_MS.map(function (ms) { return setTimeout(remeasureGlass, ms); });
}

// 把当前选的栏记在本历史项上：前进 / 后退重建这首诗时仍打开同一栏（router 的 state.qx 等字段原样保留）。
export function rememberTab(key) {
  try {
    window.history.replaceState(Object.assign({}, window.history.state, { qxTab: key }), '');
  } catch (e) { /* 频率受限时只是不记 */ }
}

function onKeydown(e) {
  var target = e.target instanceof Element ? e.target : null;
  if (!target) return;
  if (e.key === 'Enter' && target.matches('form[data-find] input') && (e.isComposing || e.keyCode === 229)) {
    // 输入法确认候选的回车不算提交（Safari 的 compositionend 先于这次 keydown）；
    // 隐式提交在本次按键的默认动作里同步触发，之后即复位。
    composing = true;
    window.setTimeout(function () { composing = false; }, 0);
  }
}

// 首页搜索卡：跳到诗集页并带上搜索词（诗集页读取 ?q= 后自动检索）。
function onSubmit(e) {
  var form = e.target instanceof Element && e.target.closest('form[data-find]');
  if (!form) return;
  e.preventDefault();
  if (composing) {
    composing = false;
    return;
  }
  var input = form.querySelector('input[name="q"]');
  var q = input ? input.value.trim() : '';
  go('list', q ? { q: q } : null);
}

// 自动关闭浮层（滚出视口、栏钉住状态变化）时，焦点若在浮层里就还给触发词。
function dismissGloss() {
  var pop = document.querySelector('.gloss-pop');
  var trigger = document.querySelector('.gloss[aria-expanded="true"]');
  var hadFocus = !!pop && pop.contains(document.activeElement);
  closeGloss();
  if (hadFocus && trigger && trigger.isConnected) trigger.focus({ preventScroll: true });
}

function updatePin(el) {
  var on = false;
  var top = '';
  if (media && media.matches && el.isConnected && el.offsetHeight > 0) {
    on = true;
    // 比视口高的栏也钉住，但按底边：先随页面滚，滚到栏底露出（留 PIN_SLACK）后停住，
    // 右栏继续滚时左栏的原文一直在眼前。top 先清掉再读，读到的才是 CSS 的 --sticky-top。
    el.style.removeProperty('top');
    var stickyTop = parseFloat(window.getComputedStyle(el).top) || 0;
    var room = window.innerHeight - PIN_SLACK - el.offsetHeight;
    if (room < stickyTop) top = Math.round(room) + 'px';
  }
  if (top) el.style.top = top;
  else el.style.removeProperty('top');
  if (on !== el.hasAttribute('data-pinned')) {
    dismissGloss();
    el.toggleAttribute('data-pinned', on);
  }
}

function updatePins() {
  pins.forEach(updatePin);
}

// 诗文 / 作者页左栏：宽屏时钉住（sticky）。放得进视口的栏钉在页眉下；更高的栏钉住底边（见 updatePin）。
// 页面重渲染后调用；字号、竖排、窗口变化时由 ResizeObserver / resize 重新判断。
export function initPin(host) {
  var old = pins.get(host.id);
  if (old && observer) observer.unobserve(old);
  pins.delete(host.id);
  var el = host.querySelector('[data-pin]');
  if (!el) return;
  pins.set(host.id, el);
  if (observer) observer.observe(el);
  updatePin(el);
}

function onScroll() {
  if (ticking) return;
  ticking = true;
  window.requestAnimationFrame(function () {
    ticking = false;
    var header = document.querySelector('.site-header');
    if (header) header.toggleAttribute('data-scrolled', window.scrollY > 8);
    var trigger = document.querySelector('.gloss[aria-expanded="true"]');
    if (!trigger || !trigger.closest('[data-pinned]')) return;
    var r = trigger.getBoundingClientRect();
    if (r.bottom < 0 || r.top > window.innerHeight) dismissGloss();
    else repositionGloss();
  });
}

export function initGlassUI() {
  document.addEventListener('keydown', onKeydown);
  document.addEventListener('submit', onSubmit);
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', updatePins);
  if (window.matchMedia) {
    media = window.matchMedia(PIN_QUERY);
    if (media.addEventListener) media.addEventListener('change', updatePins);
    var scheme = window.matchMedia('(prefers-color-scheme: dark)');
    if (scheme.addEventListener) scheme.addEventListener('change', refreshGlassSoon);
  }
  if ('MutationObserver' in window) {
    new MutationObserver(refreshGlassSoon).observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['data-theme'],
    });
  }
  if ('ResizeObserver' in window) {
    observer = new ResizeObserver(updatePins);
    pins.forEach(function (el) { observer.observe(el); });
  }
  onScroll();
}
