/* 情心 · 入口。外壳（页眉胶囊、底部标签栏）挂一次；页面由 hash 路由（src/lib/router.js）按需渲染，
   渲染器在 src/app/pages.tsx。生产构建才注册 Service Worker（开发时它会把 Vite 的模块缓存住）。 */
import './styles/index.css'

import { mountChrome } from './app/chrome'
import { RENDERERS } from './app/pages'
import { initGlassUI } from './lib/glass-ui.js'
import { startRouter } from './lib/router.js'

mountChrome()
startRouter(RENDERERS)
initGlassUI()

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch(() => {})
  })
}
