# 情心 · 慢读古典

> 慢读古典的诗词阅读站，采用应用式液态玻璃界面（[Liquid Glass UI](https://github.com/bilalgursen/liquid-glass) 的 WebGL2 折射玻璃）。以静态 JSON 数据驱动，提供诗词原文、注释、译文、赏析、创作背景和诗人信息浏览。

情心是一个纯静态、无后端的古诗词阅读项目。前端用 React 19 + Vite 构建，悬浮控件（页眉胶囊、底部标签栏、分段标签、阅读工具栏、分页、首页卡片）用 Liquid Glass UI 的组件绘制：玻璃会真实地折射、放大背后滚过的页面。运行时所有内容都由浏览器从 `data/` 目录下的 JSON 文件中 `fetch` 加载，诗词正文不写死在 HTML 里。唯一的外部请求是首页查询当地天气（见下文）。

线上地址：<https://mjliiii.github.io/QingXin/>

界面特点：折射玻璃的悬浮胶囊导航（手机为底部标签栏）、素色流光背景、今日一诗加搜索的简洁首页、原文与注解分栏（选中的栏目由一枚滑动的玻璃透镜标出）。没有 WebGL2 的浏览器、开启「减弱动态效果」或「降低透明度」时，组件自动退回 CSS 磨砂外观。

站点早先同时提供 Kyne（黑白编辑排版）和 Liquid Glass 两种界面，现只保留 Liquid Glass。旧地址 `…/QingXin/kyne/`、`…/QingXin/liquidglass/`（含 `#/poem/…` 等路由）会自动跳到根地址的同一页。

## 功能特性

- 收录约 78,660 首作品，包括全唐诗 57,607 首和宋词 21,053 首。
- 首页「今日一诗」按访客所在地的天气应景推荐：下雨推写雨的诗，晴夜推写月的诗，旁边标出当地天气；同一天同一种天气固定同一首。位置由 [GeoJS](https://www.geojs.io/) 按 IP 粗略估算（取整到约 10 公里），天气来自 [Open-Meteo](https://open-meteo.com/)，结果只缓存在浏览器本地。拿不到天气时（离线、请求失败或超过 1.5 秒），按本地日期每天固定一首。点击“换一首”随机抽取。
- 诗集浏览支持分页，以及标题 / 作者 / 名句搜索：繁简、标点归一和轻微错字容错；名句检索覆盖有注释的名篇，并容忍一字异文（如全唐诗《静夜思》作“床前看月光”）。
- 搜索词写入地址栏：从结果进入诗词再返回，搜索词、结果和滚动位置都会保留；链接可在新标签页打开。
- 诗人页支持按作品数浏览全部作者、近似姓名搜索，并可进入作者详情页。
- 诗词详情页固定展示原文、注释、译文、赏析、创作背景五个板块；原文与词序中的注释词可点按查看释义，无内容的栏目标明“未收录”。宽屏上左栏钉住原文，右栏用分段标签切换注解，并记住上次看的栏目。
- 阅读工具：复制全文、分享链接、原文竖排、字号调节，以及夜读模式：按本机时区代表城市的日出日落自动切换（例如上海夏天约 19 点、冬天约 17 点入夜；系统为深色时一直夜读），不向任何第三方发请求；手动切换保持到下一次日出或日落，之后恢复自动。
- 注释、译文、赏析、创作背景使用独立叠加层维护，不需要修改大体量原文数据。
- 构建产物 `dist/` 是纯静态文件，可部署到 GitHub Pages（仓库自带 Actions 工作流）、Netlify、Vercel 或任意静态文件服务。

## 技术栈

- React 19 + TypeScript + Vite 8，Tailwind CSS v4（玻璃组件的工具类）+ 本站自己的 `glass.css` 设计变量
- [Liquid Glass UI](https://github.com/bilalgursen/liquid-glass)（MIT，原样复制在 `src/components/liquid-glass/`，依赖 `@ui-sdk/core`、`@ui-sdk/react`）
- Hash Router：`#/home`、`#/list/:page`、`#/poem/:id`、`#/author/:slug`、`#/authors/:page`、`#/about`（诗集、诗人页可带 `?q=` 搜索词）
- 前端源码：`src/`（`app/` 页面与玻璃控件，`lib/` 数据、路由、搜索、阅读偏好等纯 JS 模块，`styles/` 样式）
- 静态数据：`data/**/*.json`
- 数据准备脚本：Node.js ESM
- 繁简转换：`opencc-js`

## 快速开始

需要 Node.js ≥ 22.7（CI 用 24）。

```bash
npm install
npm run dev        # Vite 开发服务器：http://localhost:5173（data/ 直接从仓库根目录提供）
```

预览构建产物（与 GitHub Pages 上一致，含 Service Worker 与旧地址跳转页）：

```bash
npm run build      # 类型检查 + 打包到 dist/，并复制 data/、跳转页、生成 sw.js
npm run preview    # node tools/server/serve.mjs dist → http://localhost:8080（PORT=… 可换端口）
```

## 常用命令

```bash
# 前端
npm run dev          # 开发
npm run typecheck    # TypeScript 检查
npm run build        # 生产构建 → dist/
npm run check        # 语法检查 + 单元测试 + 数据一致性校验（= cd tools && npm run check）

# 数据与注释工具（在 tools/ 下）
cd tools
npm install

# 注释覆盖或天气词表变化后，重建首页精选池、天气子池与名句检索语料
node data/build-featured.mjs

# 重建 data/** 数据
node data/prep.mjs --src ../../chinese-poetry-src

# 试运行批量注释导入，不写文件
node annotations/annotate-import.mjs --dry-run

# 导入 chinese-gushiwen 的译文、注释、赏析
node annotations/annotate-import.mjs
```

也可以使用 tools 的 npm scripts：

```bash
cd tools
npm test
npm run check
npm run validate
npm run featured
npm run prep -- --src ../../chinese-poetry-src
npm run annotate:import -- --dry-run
npm run annotate:scrape -- id t1-100 --dry-run
```

说明：`tools/annotations/annotate-import.mjs` 会联网下载数据并缓存到 `tools/.cache/`。缓存目录、`node_modules/`、`dist/` 以及 iCloud 产生的冲突副本都已在 `.gitignore` 中排除。

## 目录结构

```text
QingXin/
├── index.html                # 页面骨架（Vite 入口）：首帧主题脚本、流光背景、页眉 / 标签栏 / 页面空容器
├── kyne/index.html           # 旧地址跳转页（跳到根地址同一页；构建时原样复制）
├── liquidglass/index.html    # 旧地址跳转页（与 kyne/index.html 相同）
├── sw.js                     # Service Worker 模板：构建时写入本次产物的外壳清单
├── vite.config.ts            # 构建配置：相对路径、复制 data/ 与跳转页、生成 sw.js
├── package.json              # 前端依赖与脚本（dev / build / preview / check）
├── .github/workflows/deploy.yml # 推送 main 时构建并发布到 GitHub Pages
├── src/
│   ├── main.tsx              # 入口：挂外壳、启动路由与界面交互、注册 Service Worker
│   ├── app/
│   │   ├── chrome.tsx        # 页眉三颗玻璃胶囊 + 手机底部玻璃标签栏
│   │   ├── pages.tsx         # 六个页面的渲染器（由 router.js 调用）
│   │   ├── parts.tsx         # 玻璃控件：阅读工具栏、分段标签、分页、搜索框、首页两张卡
│   │   ├── mount.tsx         # 把 React 树同步挂进页面容器
│   │   └── icons.tsx         # 线性图标
│   ├── components/liquid-glass/ # Liquid Glass UI 组件（MIT，原样复制，勿改）
│   ├── styles/
│   │   ├── index.css         # Tailwind v4 + glass.css，夜读的 dark: 变体
│   │   └── glass.css         # 视觉样式和设计变量（Rosé Pine Dawn / Moon）
│   └── lib/                  # 纯 JS 模块（Node 单元测试直接 import）
│       ├── router.js         # hash 路由、渲染缓存与滚动恢复
│       ├── glass-ui.js       # 首页搜索提交、钉住的阅读栏、页眉滚动态
│       ├── pages.js          # 搜索 / 分页 / 今日一诗 / 诗文数据等辅助函数
│       ├── weather.js        # 首页的当地天气（GeoJS 定位 + Open-Meteo）与天气标签
│       ├── reader.js         # 阅读偏好、夜读自动切换、原文工具栏动作与注释浮层
│       ├── daylight.js       # 日出日落计算与夜读规则（纯函数）
│       ├── glass-templates.js # 内容 HTML 片段（诗卡、诗人卡、元信息等）
│       ├── templates.js      # 通用 HTML 小工具（路由链接、命中高亮、注释词定位等）
│       ├── search*.js        # 标题 / 作者 / 名句检索（含 Web Worker）
│       ├── data.js、utils.js # 数据加载与工具函数
│       └── vendor/           # 本地 OpenCC 繁→简模块（搜索词归一化）
├── data/
│   ├── manifest.json         # 数据总量、分页、分块信息
│   ├── search.json           # 全局搜索索引：[id, title, author]
│   ├── lines.json            # 名句检索语料：有注释诗词的正文
│   ├── featured.json         # 首页精选池
│   ├── weather.json          # 首页天气子池：各天气标签下的精选诗 id
│   ├── timezones.json        # 时区 → 代表城市坐标（夜读按日出日落切换用，取自 IANA tzdata）
│   ├── authors-index.json    # 作者索引，按作品数排序
│   ├── about.json            # 关于页文案
│   ├── index/page-*.json     # 诗集浏览索引，500 条/文件
│   ├── poems/*.json          # 诗词原文详情，100 首/文件
│   ├── authors/bucket-*.json # 作者简介和代表作，按 slug 哈希分 256 桶
│   └── annotations/          # 注释、译文、赏析、创作背景叠加层（格式见其中的 README.md）
└── tools/
    ├── server/
    │   └── serve.mjs         # 预览构建产物的本地静态服务器（默认 dist/）
    ├── data/
    │   ├── prep.mjs          # 从 chinese-poetry 生成 data/**
    │   ├── build-featured.mjs # 生成首页精选池、天气子池与名句检索语料
    │   ├── build-timezones.mjs # 从 tzdata 生成时区坐标表
    │   └── validate.mjs      # 只读数据一致性校验
    ├── annotations/
    │   ├── annotate-import.mjs   # 从 chinese-gushiwen 数据集导入
    │   ├── annotate-scrape.mjs   # 从古诗文网抓取（backfill / expand / id / authors）
    │   ├── crawl-all-authors.mjs # 逐作者全量抓取驱动（可并发、可断点续爬）
    │   ├── check-dups.mjs        # 只读：列出共用同一网页的兄弟 id 组
    │   ├── gushiwen-client.mjs   # 礼貌的 HTTP 客户端（节流、重试、磁盘缓存）
    │   ├── gushiwen-parse.mjs    # 纯 HTML 解析
    │   └── annotate-lib.mjs      # 归一化、相似度、语料匹配、字段转换
    ├── lib/                  # 脚本共用：路径、id/分桶/分片公式、参数解析、天气词表、tzdata 解析
    ├── tests/                # node:test 单元测试
    ├── check.mjs             # npm run check：语法检查 + 单元测试 + 数据校验
    └── package.json          # 工具脚本入口与依赖
```

分类规则：

- 根目录保留页面骨架、构建与部署配置、项目说明，例如 `index.html`、`vite.config.ts`、`package.json`、`README.md`、`.nojekyll`；`kyne/`、`liquidglass/` 只放旧地址的跳转页。
- `src/` 放前端源码：`app/` 是 React 页面与玻璃控件，`lib/` 是不依赖 React 的纯 JS 模块，`components/liquid-glass/` 是原样复制的第三方组件，`styles/` 是样式。
- `data/` 放站点运行所需的静态内容数据，包含可重建数据和手工注释叠加层。
- `tools/server/` 放预览构建产物的本地静态服务器。
- `tools/data/` 放主数据生成脚本。
- `tools/annotations/` 放注释导入、抓取、匹配和归一化脚本。
- `tools/lib/` 放脚本共用的小模块（路径、id 公式、参数解析、天气词表、tzdata 解析）；id / 分桶公式直接复用前端的 `src/lib/data.js`，天气标签名复用 `src/lib/weather.js`。

## 数据模型

诗词 ID 直接编码存储位置：

```text
t<chunk>-<index>  # 唐诗
c<chunk>-<index>  # 宋词
```

例如 `c59-66` 表示第 `59` 个 ID 分块中的第 `66` 首。每个 1000 首的分块再拆成 10 个 100 首的子文件，`src/lib/data.js` 会根据 ID 直接定位到：

```text
data/poems/0059-0.json[66]
```

核心数据分为三层：

- `data/index/page-*.json`：轻量列表索引，用于诗集分页浏览。
- `data/poems/*.json`：只读原文数据，用于详情页。
- `data/annotations/<id>.json`：可手工维护的内容叠加层，用于补充注释、译文、赏析和创作背景。

## 补充单首诗词内容

进入任意诗词详情页，地址栏会显示对应 ID，例如：

```text
#/poem/c59-66
```

在 `data/annotations/` 中新建同名 JSON 文件：

```json
{
  "id": "c59-66",
  "preface": "",
  "notes": [
    {
      "term": "明月几时有",
      "def": "化用前人诗意，以问月起兴。"
    }
  ],
  "prefaceTranslation": "",
  "translation": [
    "译文第一段。"
  ],
  "appreciation": [
    "赏析第一段。"
  ],
  "background": [
    "创作背景第一段。"
  ]
}
```

保存后刷新页面即可生效，不需要重跑数据脚本。字段可留空，前端会显示“尚未收录，敬请期待。”占位。注释词条 `term` 若与原文或词序逐字一致（可带“（拼音）”括注），原文中会自动出现可点按的释义链接。更详细的格式说明见 `data/annotations/README.md`。

新增注释后，如希望这首诗进入首页精选池、天气子池和名句检索，在 `tools/` 下运行 `node data/build-featured.mjs`。天气标签按 `tools/lib/weather-tags.mjs` 里的词表打分：强意象词（夜雨、飞雪、明月……）一处即可，单字（雨、雪、月……）要出现三次；比喻、地名等用法（风流、雨露、鬓如雪、光阴……）先排除；短标题（如《江雪》）按三倍计。改了词表同样要重跑。

自动生成的注释文件带 `source` 字段，优先级为：手写（无 `source`）> `gushiwen-web`（古诗文网抓取）> `gushiwen`（数据集导入）> `ai`。脚本只会覆盖优先级不高于自己的文件，手写文件永不被触碰；手工改好一个自动生成的文件后请删除它的 `source` 字段。详见 `data/annotations/README.md`。

## 重建诗词数据

只有在需要刷新原始诗词数据时才需要执行本步骤。先把源数据仓库克隆到 `QingXin` 的同级目录：

```bash
git clone --depth 1 https://github.com/chinese-poetry/chinese-poetry ../chinese-poetry-src
```

然后运行：

```bash
cd tools
npm install
node data/prep.mjs --src ../../chinese-poetry-src
```

脚本会重新生成：

- `data/manifest.json`
- `data/search.json`
- `data/authors-index.json`
- `data/index/`
- `data/poems/`
- `data/authors/`

脚本会保留 `data/annotations/` 目录（因此手工补充的注释不会被清空；内置种子文件 `c59-66.json` 可能会被重写）和 `data/about.json`。它还会删除 `data/featured.json`、`data/lines.json` 与 `data/weather.json`——三者由 `build-featured.mjs` 派生，不会被 prep 重建——因此重建后**必须**运行 `node data/build-featured.mjs`，否则首页无法加载、`npm run check` 会报 error。

## 批量导入注释

`tools/annotations/annotate-import.mjs` 可从 `aopao/chinese-gushiwen` 数据集中导入译文、注释和赏析，并通过作者、正文前缀和 Dice 相似度匹配到本项目的诗词 ID。

```bash
cd tools
node annotations/annotate-import.mjs --dry-run
node annotations/annotate-import.mjs
```

安全规则：

- 默认跳过已存在的注释文件。
- `--force` 只会覆盖带 `"source": "gushiwen"` 的旧导入文件。
- 手写注释不会被自动覆盖。
- 数据集中没有创作背景时，`background` 会保持为空数组。

## 网页抓取注释

绝大多数注释（4,079 / 4,120 首）来自 `tools/annotations/annotate-scrape.mjs` 对古诗文网（gushiwen.cn）的抓取，标记为 `"source": "gushiwen-web"`，含创作背景：

```bash
cd tools
node annotations/annotate-scrape.mjs id t1-100 --dry-run      # 单首试运行（c59-66 是手写种子，脚本永不触碰）
node annotations/annotate-scrape.mjs authors 李白 --limit 20   # 按作者抓取
node annotations/crawl-all-authors.mjs --pause 1 --workers 3   # 逐作者全量驱动，可断点续爬
node annotations/check-dups.mjs --quiet                        # 手改前先查共用同一网页的兄弟 id
```

抓取有 2.5 秒/请求的节流并把页面缓存到 `tools/.cache/`，可随时中断重跑。各模式、参数与「赏析投毒」检测见 `AGENTS.md`。

## 部署

推送到 `main` 后，`.github/workflows/deploy.yml` 会安装依赖、跑 `npm run check`、`npm run build`，再把 `dist/` 发布到 GitHub Pages。仓库设置需要：

- Settings → Pages → Build and deployment → Source：**GitHub Actions**

`dist/` 里带着 `data/` 的完整副本、两个旧地址跳转页、`.nojekyll` 和生成好的 `sw.js`。构建用相对路径（`base: './'`）和 hash 路由，部署在 `/QingXin/` 子路径下不需要额外 rewrite 配置；旧地址 `/kyne/`、`/liquidglass/` 由 Pages 返回各自目录下的跳转页。其他静态托管直接发布 `npm run build` 生成的 `dist/` 即可。

## 数据来源与致谢

- 诗词原文来自 [chinese-poetry/chinese-poetry](https://github.com/chinese-poetry/chinese-poetry)。
- 注释、译文、赏析与创作背景大多整理自 [古诗文网](https://www.gushiwen.cn/)（gushiwen.cn）。
- 部分译文、注释和赏析可由 [aopao/chinese-gushiwen](https://github.com/aopao/chinese-gushiwen) 导入。
- 繁简转换使用 [opencc-js](https://github.com/nk2028/opencc-js)。
- 玻璃组件来自 [Liquid Glass UI](https://github.com/bilalgursen/liquid-glass)（MIT，© Bilal Abdullah Gürşen，许可证见 `src/components/liquid-glass/LICENSE`）。

诗词原文为公有领域作品。复用本项目代码或整理后的数据前，请根据实际发布需求补充清晰的许可证说明。
