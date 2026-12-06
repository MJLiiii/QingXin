/* 情心 · Vite 配置。
   - base './'：产物全用相对路径，GitHub Pages 子路径（/QingXin/）与任何目录下都能跑。
   - data/（约 67MB、数万个 JSON）不进打包：开发时 Vite 直接从仓库根目录提供，构建结束后原样复制进 dist/。
   - sw.js 是模板：构建时把本次产物的外壳清单（index.html、旧地址跳转页、带哈希的 JS/CSS）写进 SHELL，
     缓存名带上清单的哈希，所以每次部署都会换新外壳缓存（数据缓存另放、不随部署清空）。
   - kyne/、liquidglass/ 两个旧地址跳转页与 .nojekyll 原样复制。 */
import { createHash } from 'node:crypto'
import { cpSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

const ROOT = fileURLToPath(new URL('./', import.meta.url))
const STUBS = ['kyne/index.html', 'liquidglass/index.html']

function staticSite(): Plugin {
  let outDir = ''
  const shell = new Set<string>()
  return {
    name: 'qingxin-static-site',
    apply: 'build',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir)
    },
    generateBundle(_options, bundle) {
      for (const file of Object.keys(bundle)) {
        if (/\.(js|css)$/.test(file)) shell.add('./' + file)
      }
    },
    closeBundle() {
      // 旧地址跳转页 + .nojekyll
      for (const stub of STUBS) cpSync(resolve(ROOT, stub), resolve(outDir, stub))
      if (existsSync(resolve(ROOT, '.nojekyll'))) cpSync(resolve(ROOT, '.nojekyll'), resolve(outDir, '.nojekyll'))
      // 诗文数据原样复制（跳过 iCloud 冲突副本「名字 2.json」）
      cpSync(resolve(ROOT, 'data'), resolve(outDir, 'data'), {
        recursive: true,
        filter: (src) => !/ \d/.test(src.slice(ROOT.length)),
      })
      // Service Worker：模板里的 SHELL / CACHE_NAME 换成本次构建的清单
      const list = ['./', './index.html', './kyne/', './liquidglass/', ...[...shell].sort()]
      const hash = createHash('sha256').update(list.join('\n')).digest('hex').slice(0, 10)
      const template = readFileSync(resolve(ROOT, 'sw.js'), 'utf8')
      const shellRe = /const SHELL = \[[\s\S]*?\];/
      const nameRe = /const SHELL_CACHE = '([^']+)';/
      if (!shellRe.test(template) || !nameRe.test(template)) throw new Error('sw.js: SHELL / SHELL_CACHE not found')
      const sw = template
        .replace(shellRe, `const SHELL = ${JSON.stringify(list, null, 2).replace(/"/g, "'")};`)
        .replace(nameRe, (_m, base: string) => `const SHELL_CACHE = '${base}-${hash}';`)
      writeFileSync(resolve(outDir, 'sw.js'), sw)
    },
  }
}

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss(), staticSite()],
  resolve: {
    alias: { '@': resolve(ROOT, 'src') },
  },
  server: {
    port: 5173,
    // data/ 有数万个文件：不监听（改了注释 JSON 刷新页面即可），tools/ 与前端无关。
    watch: { ignored: ['**/data/**', '**/tools/**', '**/dist/**'] },
  },
  worker: { format: 'es' },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'es2022',
    chunkSizeWarningLimit: 1500,
  },
})
