/* 情心 Service Worker —— 跨刷新/离线缓存。纯原生、零依赖。
   本文件是模板：`npm run build` 把 SHELL 换成本次产物的外壳清单（index.html、旧地址跳转页、带哈希的 JS/CSS），
   并给 SHELL_CACHE 加上清单哈希后缀，写到 dist/sw.js（见 vite.config.ts）。开发服务器不注册它（src/main.tsx）。
   两个缓存：
   - SHELL_CACHE（每次部署一个新名字）：预缓存外壳，绕过 HTTP 缓存（cache: 'reload'），新旧代码不会混装；
   - DATA_CACHE（固定名字，跨部署保留）：data/** 等其余同源 GET，按访问懒缓存。
   策略：同源 GET 一律 stale-while-revalidate——命中缓存立即返回、后台再拉新写回，二次访问秒开，
   内容更新至多滞后一次刷新；后台更新带 cache:'no-cache'（条件请求），不会把 HTTP 缓存里的旧文件写回来。
   首页的天气请求（GeoJS、Open-Meteo）与 Google Fonts 是跨域的，不经本 worker。
   activate 时删除其它所有缓存：旧部署的外壳、以及 qingxin-v1…v14 等旧版缓存。
   改动数据缓存格式时 bump DATA_CACHE。 */
const SHELL_CACHE = 'qingxin-shell';
const DATA_CACHE = 'qingxin-data-v1';
const SHELL = ['./', './index.html', './kyne/', './liquidglass/'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE)
      .then((cache) => cache.addAll(SHELL.map((url) => new Request(url, { cache: 'reload' }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k !== SHELL_CACHE && k !== DATA_CACHE).map((k) => caches.delete(k)),
      ))
      .then(() => self.clients.claim()),
  );
});

const SCOPE = new URL('./', self.location.href);
const shellURLs = new Set(SHELL.map((p) => new URL(p, SCOPE).href));

self.addEventListener('fetch', (event) => {
  const req = event.request;
  // 只管同源 GET；跨域（Google Fonts、天气接口）与非 GET 直接放行。
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  const inShell = req.mode === 'navigate' || shellURLs.has(req.url);

  event.respondWith(
    caches.open(inShell ? SHELL_CACHE : DATA_CACHE).then((cache) =>
      cache.match(req).then((cached) => {
        const network = fetch(req, { cache: 'no-cache' })
          .then((res) => {
            if (res && res.ok) cache.put(req, res.clone());
            return res;
          })
          .catch(() => cached); // 离线且未缓存 → 交由调用方处理失败
        return cached || network;
      }),
    ),
  );
});
