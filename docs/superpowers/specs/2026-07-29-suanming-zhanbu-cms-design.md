# suanming-zhanbu CMS 网站设计文档

日期：2026-07-29
状态：已确认

## 1. 概述

一个 Express + MySQL 的多语言 CMS 网站，包含前台页面渲染与管理后台。
本期不包含 AI 功能（八字/六爻），仅为 TASK.md 定义的 CMS 范围。

核心决策（已与用户确认）：

- 只做 CMS，不含 AI 功能。
- 多语言 URL：默认语言无前缀（/slug），其他语言带前缀（/en/slug）。
- 页面翻译粒度：content 与 SEO 文本字段按语言存储，slug 与
featured_image 全语言共用。
- nav/footer 按语言各存一份；head/body-end 代码全站共用。
- 部署方式：裸 Node + PM2（fork 单实例），入口 src/server.js，
  上传目录存本地磁盘。
- sitemap.xml、robots.txt、llms.txt 均生成实体静态文件响应；
  后台 textarea 编辑，保存时写入文件；sitemap 支持一键自动生成。
- 默认语言固定为中文（zh），后台仅展示不可修改。
- 支持多域名：Host 不在允许列表内返回 404；绝对 URL 用请求 Host 构造。
- 日志：自写轻量 Logger，按天生成日志文件。
- 页面保存即发布，不区分草稿/发布状态。
- 实现方案：EJS 全站 SSR + mysql2 原生 SQL（方案A）。

## 2. 技术栈与依赖

- Node.js 18+，Express 4。
- EJS：前台与后台模板渲染。
- mysql2/promise：连接池 + 手写 SQL。
- express-session：后台登录会话。
- multer：文件上传。
- 测试：node:test + supertest。
- 前端：main.css（自写），Fontawesome 走 CDN。

不引入 ORM、构建工具、前端框架。

## 3. 目录结构

```
suanming-zhanbu/
├── src/
│   ├── app.js            # Express 应用组装（导出 app，供测试）
│   ├── server.js         # 启动入口（读 env、初始化 DB、listen）
│   ├── config.js         # 环境变量读取与校验
│   ├── db/
│   │   ├── pool.js       # mysql2 连接池
│   │   ├── init.js       # 自动建表 + 种子数据
│   │   └── schema.sql    # 表结构定义
│   ├── services/
│   │   ├── languageService.js
│   │   ├── pageService.js
│   │   ├── settingService.js
│   │   └── mediaService.js
│   ├── routes/
│   │   ├── site.js       # 前台页面、robots、sitemap、llms
│   │   └── admin/
│   │       ├── index.js  # 后台路由汇总 + 鉴权中间件
│   │       ├── auth.js   # 登录/登出
│   │       ├── languages.js
│   │       ├── pages.js
│   │       ├── media.js
│   │       └── settings.js
│   └── lib/
│       ├── seo.js        # SEO 标签、JSON-LD、hreflang 构造
│       ├── logger.js     # 轻量 Logger，按天写日志文件
│       ├── seoFiles.js   # sitemap/robots/llms 生成与写文件
│       └── html.js       # 转义等小工具
├── views/
│   ├── layout.ejs        # 前台固定模板（head/nav/content/footer）
│   ├── page.ejs
│   ├── 404.ejs
│   ├── 500.ejs
│   └── admin/            # 后台各管理页
├── public/
│   ├── main.css          # 全站统一样式
│   ├── sitemap.xml       # 生成的静态文件（git 忽略）
│   ├── robots.txt        # 生成的静态文件（git 忽略）
│   └── llms.txt          # 生成的静态文件（git 忽略）
├── logs/                 # 按天日志文件（git 忽略）
├── uploads/              # 媒体上传目录（git 忽略，公开访问）
├── .env.example
├── ecosystem.config.js   # PM2 配置
├── package.json
├── README.md             # 部署文档
└── AGENTS.md             # 开发维护文档
```

## 4. 配置（环境变量）

.env 定义，config.js 启动时校验缺失项并报错退出：

- `PORT`：默认 3000。
- `DB_HOST` / `DB_PORT` / `DB_USER` / `DB_PASSWORD` / `DB_NAME`。
- `ADMIN_USERNAME` / `ADMIN_PASSWORD`：后台唯一账号。
- `SESSION_SECRET`：会话签名密钥。
- `UPLOAD_DIR`：默认 `./uploads`。

站点级配置存数据库 settings 表（后台可改）：
allowed_domains（换行分隔，首个为主域名）、home_slug、
head_code、body_end_code、sitemap_xml、robots_txt、llms_txt、
以及分语言的 nav_html.{lang}、footer_html.{lang}。

## 5. 数据模型

四张表，启动时由 init.js 按 schema.sql 自动创建（CREATE TABLE IF NOT EXISTS），
并写入种子数据（zh 默认语言、en 语言、示例首页、home_slug 设置）。

### languages

| 字段 | 类型 | 说明 |
|---|---|---|
| lang_code | VARCHAR(10) PK | 如 zh、en |
| english_name | VARCHAR(64) | 如 Chinese |
| locale_name | VARCHAR(64) | 如 简体中文 |
| is_default | TINYINT(1) | 固定 zh 为 1，不可修改 |
| is_enabled | TINYINT(1) | 停用后前台不渲染 |

### pages

| 字段 | 类型 | 说明 |
|---|---|---|
| id | INT AUTO PK | |
| slug | VARCHAR(191) UNIQUE | 全语言共用 |
| name | VARCHAR(191) | 后台显示名称 |
| featured_image | VARCHAR(500) | 图片 URL，全语言共用 |
| created_at / updated_at | DATETIME | |

### page_translations

| 字段 | 类型 | 说明 |
|---|---|---|
| id | INT AUTO PK | |
| page_id | INT FK→pages | 级联删除 |
| lang_code | VARCHAR(10) FK→languages | |
| content | MEDIUMTEXT | 页面 HTML，原样输出 |
| title | VARCHAR(255) | SEO title |
| description | VARCHAR(500) | meta description |
| faq | JSON | [{question, answer}] |

唯一约束：(page_id, lang_code)。

### settings

| 字段 | 类型 | 说明 |
|---|---|---|
| setting_key | VARCHAR(191) PK | 分语言项带后缀，如 nav_html.en |
| setting_value | MEDIUMTEXT | |

## 6. 前台路由与渲染

### 路由规则

- 域名校验中间件：请求 Host 不在 allowed_domains 内 → 404；
  允许列表为空时不校验（便于首次部署）。/admin 不受此限制。
- `GET /` → 用 home_slug 渲染默认语言首页。
- `GET /{home_slug}` → 301 到 `/`。
- `GET /{slug}` → 渲染默认语言页面。
- `GET /en` → 渲染英文首页。
- `GET /en/{home_slug}` → 301 到 `/en`。
- `GET /en/{slug}` → 渲染英文页面。
- 语言前缀匹配"已启用且非默认"的语言；无匹配翻译或语言未启用 → 404。
- `GET /uploads/*` → 静态文件；`GET /main.css`、`/sitemap.xml`、
  `/robots.txt`、`/llms.txt` → public 目录静态响应。
- 保留路径不允许作为页面 slug：admin、uploads、main.css、
  sitemap.xml、robots.txt、llms.txt，以及任意已存在的语言代码。

### 渲染流程

layout.ejs 固定结构：

1. head：编码、viewport、SEO 标签（见第 7 节）、main.css、
   Fontawesome CDN、settings.head_code 原样注入。
2. body 开头：nav_html.{lang} 原样注入。
3. 中部：page_translations.content 原样注入（不转义）。
4. 尾部：footer_html.{lang} 原样注入。
5. body 结束前：settings.body_end_code 原样注入。

后台录入的 HTML 视为可信内容（唯一管理员），不做 sanitize。

## 7. SEO 输出规范

每个页面 head 中动态渲染（由 lib/seo.js 构造，文本值做 HTML 转义）：

- `<html lang="{lang}" dir="ltr">`。
- `<title>` 与 `<meta name="description">`。
- canonical：绝对 URL（请求 Host + 路径），默认语言无前缀。
- OG：og:title、og:description、og:url、og:image（取 pages.featured_image
  转绝对 URL，全语言同一张）、og:type=website、og:locale。
- Twitter：card=summary_large_image、title、description、image。
- hreflang：对该页面每个"已启用且存在翻译"的语言输出一条
  alternate 链接；x-default 指向默认语言 URL；域名用请求 Host。
- JSON-LD：WebPage（name、description、url、inLanguage）；
  faq 非空时追加 FAQPage（mainEntity 为问答对）。

featured_image 为空时省略 og:image / twitter:image。
绝对 URL 均基于请求 Host 构造（已通过域名校验），协议取
 X-Forwarded-Proto，缺省 https。

### SEO 文件（静态实体文件）

三个文件内容存 settings，同时生成实体文件到 public/ 目录，
由静态中间件直接响应，不走动态路由：

- 后台保存时：写 settings + 同步写 public/ 对应文件。
- 启动时：若 public/ 文件缺失，从 settings 重建（含空值兜底）。
- sitemap.xml：后台"自动生成"按钮遍历启用语言 × 有翻译的页面，
  生成 urlset（每条带 xhtml:link hreflang 含 x-default，
  lastmod 取 updated_at）填入 textarea；域名用主域名
  （allowed_domains 首个）；保存时写入文件。
- robots.txt：为空时生成默认内容（Allow all + Sitemap 行 +
  Disallow /admin，Sitemap 用主域名）写入文件。
- llms.txt：为空时写入 `# Site` 加主域名的兜底内容。

## 8. 管理后台

路径前缀 /admin，全部页面 EJS 服务器渲染，写操作统一 POST 表单，
成功后 302 重定向回列表页（PRG 模式）。

### 登录

- `GET /admin/login` 登录表单；`POST /admin/login` 校验 env 账号密码。
- 校验通过写 session（httpOnly cookie）；失败回显错误。
- 鉴权中间件保护除 login 外的所有 /admin 路由，未登录 302 到登录页。
- `POST /admin/logout` 销毁会话。

### 防暴力破解

- 内存计数器按 IP 记录登录失败次数，不引入额外依赖。
- 15 分钟内失败满 5 次：该 IP 锁定 15 分钟，
  期间 POST /admin/login 直接返回 429 与提示文案。
- 登录成功清零该 IP 计数；计数过期自动清理。
- 密码比对用 crypto.timingSafeEqual，防时序探测。
- 每次失败记录日志（时间、IP），便于事后排查。
- 内存计数依赖单进程：PM2 固定 fork 模式单实例，
  ecosystem.config.js 中明确配置，重启后计数重置可接受。

### 语言管理（/admin/languages）

- 列表展示全部语言；新增/编辑表单（langCode、English Name、
  Locale Name、isEnabled）。
- isDefault 仅展示：固定 zh 为默认语言，不提供修改入口。
- 阻止操作：停用/删除默认语言；删除已有翻译引用的语言。

### 页面管理（/admin/pages）

- 列表：slug、name、各语言翻译状态、编辑/删除入口。
- 新建：slug + name；slug 校验格式（小写字母数字连字符）且不与保留路径冲突。
- 编辑页：页级字段（name、featured_image URL 输入）不随语言切换；
  其下语言标签切换，每语言一套表单：
  content（textarea）、title、description、
  FAQ（问答行可增删，提交为 JSON）。
- 删除页面：级联删除翻译；home_slug 指向的页面阻止删除。

### 媒体管理（/admin/media）

- 列出 UPLOAD_DIR 下文件：文件名、大小、修改时间、公开 URL。
- 上传（multer）：文件名安全化（去路径分隔符、空白转连字符；
  重名时追加时间戳），大小上限 20MB。
- 删除文件：校验文件名合法性，防路径穿越（拒绝 `..`、分隔符）。
- 提供"复制 URL"按钮（/uploads/{filename}）。

### 站点设置（/admin/settings）

- 常规：allowed_domains（textarea，每行一个，首个为主域名）、
  home_slug（下拉选已有页面 slug）。
- 代码注入：head_code、body_end_code（textarea）。
- nav/footer：每个启用语言各一组 textarea。
- SEO 文件：sitemap_xml（textarea + 自动生成按钮）、
  robots_txt、llms_txt（textarea）；保存时写入静态文件。

## 9. 错误处理

- 前台 404：固定 404.ejs，套用 nav/footer，HTTP 404。
- 未捕获异常：错误中间件记录日志（时间、方法、路径、堆栈），
  返回 500.ejs，不向用户暴露堆栈。
- 数据库连接失败：启动阶段直接报错退出，日志说明原因。
- 后台表单校验失败：回显表单 + 错误信息，HTTP 400。
- 登录锁定期间：返回 429 页面提示稍后重试。
- 上传失败/超限：媒体页显示错误提示。
- Host 不在允许列表：前台返回 404 页。

### 日志（lib/logger.js）

- 自写轻量 Logger 类，构造函数参数为 name。
- name 非空：写 logs/{name}.{date}.log；为空：写 logs/{date}.log；
  date 格式 YYYY-MM-DD，按天自然切割。
- 同时输出 console，格式 `[时间] [级别] 消息`，级别 info/warn/error。
- 追加写入，目录不存在时自动创建；写文件失败不影响请求处理。

## 10. 测试策略

- 框架：node:test + supertest，针对导出的 app 实例。
- 测试库：独立 MySQL 数据库，由 `DB_NAME_TEST` 或测试 env 指定，
  每轮测试前重建表。
- 覆盖用例：
  - 页面渲染：/ 与 /en/{slug} 返回正确 content。
  - SEO：title、description、canonical、hreflang、JSON-LD 存在且正确。
  - 301：/{home_slug} → /，/en/{home_slug} → /en。
  - 404：不存在 slug、未启用语言。
  - sitemap.xml、robots.txt、llms.txt 静态响应；保存后文件更新；
    sitemap 自动生成内容正确。
  - 域名校验：合法 Host 正常，非法 Host 404，空列表放行。
  - Logger：文件命名（含/不含 name）与按天切割。
  - 鉴权：未登录访问 /admin/* 重定向；登录成功/失败。
  - 防暴力：连续 5 次失败后第 6 次返回 429；成功后计数清零。
  - CRUD：语言、页面、翻译、设置的增删改查。
  - 媒体：上传、列表、删除、非法文件名拒绝。

## 11. 交付物

- 完整源码，启动即自动建表 + 种子数据。
- README.md：环境要求、MySQL 准备、.env 配置说明、
  npm 安装、PM2 启动步骤、备份建议（数据库 + uploads）。
- AGENTS.md：目录结构说明、编码约定（POST 表单、PRG、
  服务层职责）、常用命令（启动、测试）、扩展新语言的步骤。
- .env.example：全部环境变量及注释。
- ecosystem.config.js：PM2 进程配置。

## 12. 明确不做（YAGNI）

- AI 功能（八字/六爻）、聊天、流式输出。
- 用户注册/多用户/权限体系。
- 可视化编辑器、页面版本历史、草稿状态。
- 图片压缩/缩略图处理。
- 除 zh/en 外的语言（结构已预留，后台可自行添加）。
- Docker 部署（仅 PM2 文档）。
