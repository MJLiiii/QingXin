/* 应用外壳的护栏：sw.js 是构建模板（vite.config.ts 的 qingxin-static-site 插件把本次产物的外壳清单写进
   SHELL、给 SHELL_CACHE 加清单哈希后缀），两个旧地址跳转页必须字节一致且会被复制进 dist/，
   跳转页的 '../?' 分支与根页去掉空查询的逻辑只能一起删（二者是同一套过渡机制的两半）。 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const read = (p) => readFileSync(join(ROOT, p), 'utf8');

const sw = read('sw.js');
const vite = read('vite.config.ts');

test('the sw.js template lists the shell pages the build plugin starts from', () => {
  const shell = /const SHELL = \[([\s\S]*?)\];/.exec(sw);
  assert.ok(shell, 'sw.js must declare `const SHELL = [ … ];` (the build replaces it)');
  const list = [...shell[1].matchAll(/'([^']+)'/g)].map((m) => m[1]);
  assert.deepEqual(list, ['./', './index.html', './kyne/', './liquidglass/']);
  // 插件写进 dist/sw.js 的清单以同样四项开头，后接带哈希的 JS/CSS。
  assert.match(vite, /\['\.\/', '\.\/index\.html', '\.\/kyne\/', '\.\/liquidglass\/', \.\.\.\[\.\.\.shell\]\.sort\(\)\]/);
});

test('sw.js keeps one per-deploy shell cache and one versioned data cache', () => {
  assert.match(sw, /const SHELL_CACHE = 'qingxin-shell';/);
  assert.match(sw, /const DATA_CACHE = 'qingxin-data-v\d+';/);
  // activate 只留这两个：旧部署的外壳与 qingxin-v1…v14 等旧版缓存一并删掉。
  assert.match(sw, /k !== SHELL_CACHE && k !== DATA_CACHE/);
});

test('the build copies both redirect stubs and the data folder', () => {
  assert.match(vite, /const STUBS = \['kyne\/index\.html', 'liquidglass\/index\.html'\]/);
  assert.match(vite, /cpSync\(resolve\(ROOT, 'data'\), resolve\(outDir, 'data'\)/);
  assert.match(vite, /base: '\.\/'/, 'relative base: the site lives under /QingXin/ on Pages');
});

test('the two legacy redirect stubs are byte-identical', () => {
  assert.equal(read('kyne/index.html'), read('liquidglass/index.html'));
});

test('the stub redirect to ../? and the root ? strip are removed together', () => {
  // 旧 worker 缓存里的根页可能仍是界面选择页：从根转来的 stub 去 '../?'（缓存里没有的地址），
  // 根页再把这个空查询去掉。删其中一半，另一半就会来回跳或留下 ?。
  assert.match(read('kyne/index.html'), /fromRoot \? '\.\.\/\?' : '\.\.\/'/);
  assert.match(read('index.html'), /\/\\\?\$\/\.test\(window\.location\.href\.split\('#'\)\[0\]\)/);
});
