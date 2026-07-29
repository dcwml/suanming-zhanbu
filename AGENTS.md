# AGENTS.md — 开发维护文档

## 目录结构

```
src/
├── app.js          # Express 应用组装（导出 createApp）
├── server.js       # 启动入口（初始化 DB、SEO 文件、监听端口）
├── config.js       # 环境变量读取与校验
├── db/
│   ├── pool.js     # mysql2 连接池（getPool/setPool/closePool）
│   ├── init.js     # 自动建表 + 种子数据
│   └── schema.sql  # 4 张表定义
├── services/
│   ├── languageService.js  # 语言 CRUD
│   ├── pageService.js      # 页面 + 翻译 CRUD
│   ├── settingService.js   # 键值设置
│   └── mediaService.js     # 文件管理
├── routes/
│   ├── site.js     # 前台路由（域名校验、多语言渲染、SEO）
│   └── admin/      # 后台路由（auth, languages, pages, media, settings）
└── lib/
    ├── seo.js      # SEO 标签构造器
    ├── logger.js   # 按天日志
    ├── seoFiles.js # sitemap/robots/llms 生成
    └── html.js     # HTML 转义
```

## 编码约定

- **写操作**：统一 POST 表单提交，成功后 302 重定向（PRG 模式）
- **服务层**：所有数据库操作封装在 services/ 中，路由层不直接写 SQL
- **视图**：EJS 模板，后台使用 layout.ejs 统一布局
- **SEO**：由 lib/seo.js 统一构造，文本值做 HTML 转义
- **错误处理**：前台 404/500 使用专用模板；后台表单校验失败返回 400 + 回显

## 常用命令

```bash
# 启动开发
npm run dev

# 启动生产
npm start

# PM2
pm2 start ecosystem.config.js

# 测试（逐个文件）
set DB_PASSWORD=root
node --test tests/site.test.js
```

## 扩展新语言

1. 后台 → 语言管理 → 新增语言（填入 lang_code、英文名、本地名）
2. 后台 → 页面管理 → 编辑页面 → 在新语言标签下填写内容
3. 后台 → 设置 → 填写新语言的 nav/footer HTML
4. 前台自动生效：`/{lang_code}/{slug}`

## 数据库

- 4 张表：languages, pages, page_translations, settings
- 启动时自动 CREATE TABLE IF NOT EXISTS + 种子数据
- page_translations 通过 (page_id, lang_code) 唯一约束关联
- settings 为键值对，分语言项使用后缀（如 nav_html.en）
