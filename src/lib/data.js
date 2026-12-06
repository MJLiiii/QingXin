import { pad3, pad4 } from './utils.js';

var cache = new Map();
// 数据路径相对站点根目录：浏览器里是页面（index.html，hash 路由，地址恒为站点根）的 baseURI——
// 构建后本模块被打进 assets/ 下的带哈希文件，不能再按 import.meta.url 推算；Node 测试里没有 document，
// 退回按本模块位置（src/lib/）求仓库根目录。只在函数里读浏览器全局。
var ROOT = null;

export function dataRoot() {
  if (!ROOT) ROOT = globalThis.document ? new URL('./', globalThis.document.baseURI) : new URL(/* @vite-ignore */ '../../', import.meta.url);
  return ROOT;
}
// 每个原文子文件的诗数：与 manifest.subChunkSize / tools/data/prep.mjs 的 SUBCHUNK_SIZE 一致
//（这里不读 manifest，省一次请求）；tools/lib/ids.mjs 复用并由 tools/tests/ids.test.mjs 钉住。
export var SUB_CHUNK = 100;
// 诗集每页条数（glass-pages.js 的 DISPLAY 与下面的预取共用）；manifest.pageSize 必须能被它整除。
export var LIST_PAGE_SIZE = 25;

export async function fetchJSON(path) {
  if (cache.has(path)) return cache.get(path);
  var res = await fetch(new URL(path, dataRoot()));
  if (!res.ok) {
    var err = new Error(path + ' -> ' + res.status);
    err.status = res.status;
    throw err;
  }
  var data = await res.json();
  cache.set(path, data);
  return data;
}

export function preloadJSON(path) {
  return fetchJSON(path).catch(function () { return null; });
}

export function parseId(id) {
  var m = /^([tc])(\d+)-(\d+)$/.exec(id || '');
  if (!m) return null;
  return { kind: m[1] === 't' ? 'shi' : 'ci', chunk: +m[2], i: +m[3] };
}

export async function loadPoem(id) {
  var loc = parseId(id);
  if (!loc) return null;
  var sub = Math.floor(loc.i / SUB_CHUNK);
  var slice = await fetchJSON('data/poems/' + pad4(loc.chunk) + '-' + sub + '.json');
  return slice[loc.i % SUB_CHUNK] || null;
}

// 仅 404（确无该文件）返回 null；网络等其它失败照常抛出，由调用方决定如何降级。
export async function loadAnnotation(id) {
  try {
    return await fetchJSON('data/annotations/' + encodeURIComponent(id) + '.json');
  } catch (e) {
    if (e && e.status === 404) return null;
    throw e;
  }
}

export function authorBucket(slug) {
  var h = 0;
  for (var i = 0; i < slug.length; i++) h = (h * 31 + slug.charCodeAt(i)) >>> 0;
  return h % 256;
}

export async function loadAuthor(slug) {
  if (!slug) return null;
  try {
    var bundle = await fetchJSON('data/authors/bucket-' + pad3(authorBucket(slug)) + '.json');
    return bundle[slug] || null;
  } catch (e) {
    if (e && e.status === 404) return null;
    throw e;
  }
}

export async function preloadListPage(displayPage) {
  var manifest = await fetchJSON('data/manifest.json');
  var perFile = manifest.pageSize / LIST_PAGE_SIZE;
  var file = Math.floor(Math.max(0, displayPage || 0) / perFile);
  return preloadJSON('data/index/page-' + pad4(file) + '.json');
}
