# suanming-zhanbu CMS

多语言 CMS 网站，基于 Express + MySQL + EJS 服务器端渲染。

## 环境要求

- Node.js 18+
- MySQL 5.7+ / 8.0+

## 快速开始

### 1. 准备数据库

```sql
CREATE DATABASE suanming_zhanbu CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

### 2. 配置环境变量

```bash
cp .env.example .env
# 编辑 .env 填入实际值
```

### 3. 安装依赖

```bash
npm install
```

### 4. 启动

```bash
npm start
```

首次启动自动建表 + 写入种子数据（zh/en 语言、示例首页、home_slug 设置）。

### 5. PM2 部署

```bash
npm install -g pm2
pm2 start ecosystem.config.js
pm2 save
```

## 管理后台

访问 `/admin/login`，使用 `.env` 中的 `ADMIN_USERNAME` / `ADMIN_PASSWORD` 登录。

功能：
- 页面管理（多语言内容、SEO 设置、FAQ）
- 语言管理（新增/编辑/启停语言）
- 媒体文件管理（上传/删除/复制 URL）
- 站点设置（域名、导航、页脚、代码注入、SEO 文件）

## 多语言 URL 规则

- 默认语言（中文）：`/{slug}`
- 其他语言：`/{lang}/{slug}`（如 `/en/about`）
- 首页：`/`（默认语言）、`/en`（英文）
- 访问 `/{home_slug}` 自动 301 到 `/`

## SEO 特性

每页自动输出：title、meta description、canonical、OG 标签、Twitter Card、hreflang（含 x-default）、JSON-LD（WebPage + FAQPage）。

静态 SEO 文件：`sitemap.xml`（支持后台一键生成）、`robots.txt`、`llms.txt`。

## 测试

```bash
# 需要 MySQL 中创建测试数据库
mysql -e "CREATE DATABASE IF NOT EXISTS suanming_zhanbu_test CHARACTER SET utf8mb4;"

# 设置数据库密码（如需要）
set DB_PASSWORD=root

# 逐个运行测试（共享测试数据库，不支持并行）
node --test tests/config.test.js
node --test tests/logger.test.js
# ... 或全部：
for %f in (tests\*.test.js) do node --test %f
```

## 备份建议

- 数据库：`mysqldump -u root -p suanming_zhanbu > backup.sql`
- 上传目录：定期备份 `uploads/` 文件夹

## 目录结构

```
src/
├── app.js          # Express 应用组装
├── server.js       # 启动入口
├── config.js       # 环境变量
├── db/             # 数据库（pool, schema, init）
├── services/       # 业务逻辑
├── routes/         # 路由（site + admin）
└── lib/            # 工具（seo, logger, seoFiles, html）
views/              # EJS 模板
public/             # 静态资源
tests/              # 测试
```
