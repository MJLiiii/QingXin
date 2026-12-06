/* 把一棵 React 树同步挂进一个页面容器（#page-<name>），语义与原先的 host.innerHTML = … 相同：
   每次渲染都换一个新的 root，旧 DOM 整个丢掉（搜索框、分页等的原生监听随之消失，不会重复绑定），
   flushSync 保证返回时 DOM 已就绪——渲染器紧接着要 initPin()、wireLiveSearch()、聚焦按钮。 */
import type { ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { createRoot, type Root } from 'react-dom/client'

const roots = new WeakMap<Element, Root>()

export function mount(host: HTMLElement, node: ReactNode) {
  const old = roots.get(host)
  if (old) {
    try {
      old.unmount()
    } catch {
      /* 渲染失败时 router 会直接写 innerHTML（errorSection），旧树的节点已不在：照样换新 */
    }
  }
  host.textContent = ''
  const root = createRoot(host)
  roots.set(host, root)
  flushSync(() => root.render(node))
}

/** 页面容器：index.html 里的 #page-<name>。 */
export function pageHost(name: string) {
  const host = document.getElementById('page-' + name)
  if (!host) throw new Error('#page-' + name + ' is missing')
  return host
}

/** 已转义 / 已构造好的 HTML 片段（glass-templates.js、templates.js 的纯函数产物）。 */
export function html(markup: string) {
  return { __html: markup }
}
