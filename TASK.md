# 项目

## 技术栈

- node.js
- express
- MySQL
- 部署: 直接 node index.js 。 可以使用 pm2 。 单进程实例部署。

## 项目需求

- 一个完整的网站，包括前端页面、管理后台、数据库。
- SEO 友好。 TDK, html lang/ltr, OG/TWITTER, canonical, hreflang/x-default, schema 等。支持 robots.txt, sitemap.xml, llms.txt 。
- sitemap.xml 提供自动生成按钮。可在管理后台使用 textarea 编辑。
- robots.txt 在管理后台提供 textarea 编辑。为空时，生成默认内容。
- llms.txt 在管理后台提供 textarea 编辑。
- 支持多语言。默认中文，支持英文。（预留功能，但暂时不考虑其他语言）
- 由环境变量定义用户名和密码，这是管理后台唯一的用户。不需要用户管理的功能。
- 要有日志功能。按天生成日志文件。
- 编写 README.md ，告诉我如何部署这个项目来使用。
- 编写 AGENTS.md ，方便后续开发和维护。

### 页面

- 每个页面都是 HTML 代码，使用 textarea 编辑，不需要可视化编辑器。保存到数据库。
- 每个页面都有自己的 SEO 设置， 包括 slug, title, description, featured image, FAQ 。支持多语言。
- 页面渲染时，自动渲染 SEO 相关的元素。 title, meta description, og/twitter, canonical, hreflang/x-default, schema 等。
- HTML 模板是固定的， HTML head 的代码也是固定的（title, description 等内容是动态渲染的）。 使用同一个 nav 组件，使整个网站的导航栏保持一致。
- 整站通用的样式统一写在 main.css 里面，在 HTML 模板中统一引用。
- 使用 fontawesome 图标库。使用 CDN 引入。

### 管理后台

- 语言管理。 langCode, English Name, Locale Name, isDefault（固定中文为默认语言，此项仅展示，不支持修改）, isEnabled
- 媒体文件管理。指定一个上传目录 ，管理里面的所有文件（不限于图片）。可公开访问。
- 页面管理。 slug, name（管理后台显示的名称）, content（HTML 代码）， title（seo title）, description（meta description）, featured image, FAQ（用于 schema）
- 页面不需要草稿状态。保存即发布。
- 可以设置 header 和 after body 的内容。可以设置 footer 的内容。 方便添加 GTM 等代码。
- 使用 textarea 编辑统一的 nav 组件。
- 设置首页 slug 。 当访问 / 时，根据这个 slug 读取页面。 当访问 /{home_slug} 时，跳转到 /。
- 设置域名，允许多个。符合的则继续执行，不符合则 404 。需要使用 host 值的地方？（如 hreflang），使用 head 中的 host 值。

### 一些细节

- 关于 slug
  - 中文 `/{slug}` ， 英语 `/en/{slug}`
  - hreflang 指向对应路径, x-default 指向默认语言
  - 每个页面统一 slug ，不管哪种语言。保存时检查是否存在重复。
- 关于多语言
  - slug 固定，不跟随语言变化。
  - featured image 固定，不跟随语言变化。
  - 其他的，如 content, title, description 等，根据语言变化。
- 基本的 HTML 模板
  - 包含 html, head, body 标签，不包含 header/footer/nav 等标签。
  - 管理后台的统一 nav ，需要多语言。不同语言的 nav 是不同的。
  - 管理后台的 head 和 after body 不需要多语言。任何语言的 GTM 代码都是统一的。
