/* 常驻外壳：页眉三颗玻璃胶囊（品牌 / 导航 / 夜读）与手机底部标签栏，挂载一次、不随路由重建。
   导航链接保留 .site-nav__link[data-nav]：router.js 的 show() 按它设 aria-current（诗文页归「诗集」等），
   点击由 router 的委托处理；夜读按钮是 [data-action="theme"]，aria-pressed 由 reader.js syncControls() 维护。
   玻璃全部来自 Liquid Glass UI（WebGL2 折射；没有 WebGL2 时是组件自带的 CSS 磨砂外观）。 */
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'

import { GlassButton, GlassCard } from '@/components/liquid-glass'

import { BUTTON_TINT, HEADER } from './glass'
import { BookIcon, HomeIcon, InfoIcon, PoetIcon, ThemeIcon } from './icons'

const NAV = [
  { nav: 'home', label: '首页', Icon: HomeIcon },
  { nav: 'list', label: '诗集', Icon: BookIcon },
  { nav: 'authors', label: '诗人', Icon: PoetIcon },
  { nav: 'about', label: '关于', Icon: InfoIcon },
]

function Header() {
  return (
    <>
      <GlassButton asChild size="lg" tint={BUTTON_TINT}>
        <a className="capsule brand" href="#/home" data-nav="home" aria-label="情心 · 返回首页">
          <span className="brand__name">情心</span>
        </a>
      </GlassButton>
      <GlassCard role="navigation" aria-label="主导航" className="capsule site-nav rounded-full" {...HEADER}>
        {NAV.map(({ nav, label }) => (
          <a key={nav} className="site-nav__link" href={`#/${nav}`} data-nav={nav}>
            {label}
          </a>
        ))}
      </GlassCard>
      <GlassButton
        size="lg"
        tint={BUTTON_TINT}
        className="capsule theme-btn"
        data-action="theme"
        title="日落后自动夜读、日出后恢复；手动切换保持到下一次日出或日落"
        icon={<ThemeIcon />}
        iconPosition="start"
      >
        <span className="theme-btn__label">夜读</span>
      </GlassButton>
    </>
  )
}

function TabBar() {
  return (
    <GlassCard role="navigation" aria-label="底部导航" className="tabbar rounded-full" {...HEADER}>
      {NAV.map(({ nav, label, Icon }) => (
        <a key={nav} className="site-nav__link tabbar__item" href={`#/${nav}`} data-nav={nav}>
          <Icon />
          <span className="tabbar__label">{label}</span>
        </a>
      ))}
    </GlassCard>
  )
}

export function mountChrome() {
  const header = document.getElementById('site-header')
  const tabbar = document.getElementById('site-tabbar')
  if (header) {
    const root = createRoot(header)
    flushSync(() => root.render(<Header />))
  }
  if (tabbar) {
    const root = createRoot(tabbar)
    flushSync(() => root.render(<TabBar />))
  }
}
