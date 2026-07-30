# WordPress REST API 文档

本文档描述了用于管理 WordPress 媒体库和页面的关键 REST API 接口。

**注意**：
*   **API 基础 URL** (Base URL) 和 **身份验证信息** (Authentication) 请参考项目根目录下的 [PROJECT_INFO.md](../PROJECT_INFO.md)。
*   所有的写操作（POST, PUT, DELETE）都需要进行身份验证。推荐使用 Basic Auth (Application Passwords)。

## 1. 列出媒体库现有图片

获取媒体库中已上传的图片列表。

*   **方法**: `GET`
*   **端点**: `/wp-json/wp/v2/media`
*   **参数**:
    *   `mime_type`: (可选) 筛选特定类型，例如 `image/jpeg`。
    *   `per_page`: (可选) 每页返回的数量，默认为 10，最大 100。
    *   `page`: (可选) 页码。
*   **示例请求**:
    ```http
    GET /wp-json/wp/v2/media?mime_type=image/jpeg&per_page=20
    ```

## 2. 上传图片到媒体库

上传图片文件并获取其 ID, URL 和 ALT 信息。

*   **方法**: `POST`
*   **端点**: `/wp-json/wp/v2/media`
*   **Header**:
    *   `Content-Disposition`: `attachment; filename="filename.jpg"`
    *   `Content-Type`: 图片的 MIME 类型 (e.g., `image/jpeg`, `image/png`)
    *   `Authorization`: `Basic base64(username:app_password)`
*   **Body**: 图片的二进制数据 (Raw binary data)。
*   **响应 (JSON)**:
    ```json
    {
        "id": 123,
        "source_url": "https://example.com/wp-content/uploads/2023/10/image.jpg",
        "alt_text": "",
        "title": { "rendered": "image" }
    }
    ```
    *注意：上传时 `alt_text` 通常为空，建议上传后通过更新接口设置，或者在上传请求中尝试附带参数（视具体实现而定，通常标准接口仅处理二进制流时较难同时附带元数据，可能需要二次调用更新接口）。*

## 3. 获取所有页面的列表

获取网站上所有页面的列表。

*   **方法**: `GET`
*   **端点**: `/wp-json/wp/v2/pages`
*   **参数**:
    *   `per_page`: (可选) 每页返回的数量。
    *   `status`: (可选) 页面状态，如 `publish` (已发布), `draft` (草稿), `private` (私有)。默认仅返回 `publish`。获取非发布状态需要验证权限。
*   **示例请求**:
    ```http
    GET /wp-json/wp/v2/pages?per_page=100&status=publish
    ```

## 4. 创建页面

创建一个新的页面。

*   **方法**: `POST`
*   **端点**: `/wp-json/wp/v2/pages`
*   **Header**:
    *   `Content-Type`: `application/json`
    *   `Authorization`: `Basic base64(username:app_password)`
*   **Body (JSON)**:
    ```json
    {
        "title": "新页面标题",
        "content": "页面内容 HTML",
        "status": "publish", // 可选: publish, draft, private, pending
        "slug": "new-page-slug" // 可选
    }
    ```
*   **响应**: 返回新创建页面的完整对象，包含生成的 `id`。

## 5. 获取单个页面信息

获取指定页面的详细信息，包括 id, title, content, slug 等。

*   **方法**: `GET`
*   **端点**: `/wp-json/wp/v2/pages/<id>`
    *   `<id>`: 页面的 ID。
*   **参数**:
    *   `context`: (可选) 响应上下文，可选值为 `view` (默认), `embed`, `edit`。`edit` 上下文可获取完整内容，需要编辑权限。
*   **示例请求**:
    ```http
    GET /wp-json/wp/v2/pages/123
    ```
*   **响应 (JSON)**:
    ```json
    {
        "id": 123,
        "title": {
            "rendered": "页面标题"
        },
        "content": {
            "rendered": "页面内容 HTML",
            "protected": false
        },
        "slug": "page-slug",
        "status": "publish",
        "link": "https://example.com/page-slug"
    }
    ```
*   **说明**: 如果需要获取非发布状态的页面，需要进行身份验证。

## 6. 更新页面的 post_content

更新指定页面的内容。

*   **方法**: `POST` (或 `PUT`)
*   **端点**: `/wp-json/wp/v2/pages/<id>`
    *   `<id>`: 要更新的页面 ID。
*   **Header**:
    *   `Content-Type`: `application/json`
    *   `Authorization`: `Basic base64(username:app_password)`
*   **Body (JSON)**:
    ```json
    {
        "content": "更新后的新内容 HTML"
    }
    ```
*   **说明**: 仅需发送需要更改的字段。

## 7. 本 CMS 实现说明

上面几节描述的是 WordPress 官方 REST API 的行为。本项目（Express 5 + MySQL 的多语言 CMS）在 `/wp-json` 下实现了其中一个**兼容子集**，目的是让现有的 WordPress 工具链（如 `w.py`）无需改造即可拉取/推送内容。以下是与官方 WordPress 的差异，实际对接时以本节为准。

### 7.1 身份验证

*   **所有** `/wp-json` 接口都需要 Basic Auth（应用密码），**包括 GET 读操作**——官方 WP 允许匿名读取已发布内容，本 CMS 不允许。
*   应用密码在后台「应用密码」页面（`/admin/app-passwords`）生成，创建时明文只显示一次。用户名使用后台管理员用户名（`ADMIN_USERNAME`）。
*   密码校验时会忽略空格，因此 WP 风格的 `xxxx xxxx xxxx` 分组写法与连写形式都可以使用。
*   认证失败达 **5 次 / 15 分钟**即锁定来源 IP，此后返回 `429 rest_too_many_attempts`；成功认证会清空该 IP 的失败计数。
*   未带凭据返回 `401 rest_not_logged_in`，凭据错误返回 `401 rest_authentication_error`，均带 `WWW-Authenticate: Basic realm="wp-json"`。
*   错误响应统一为 WP 风格的 `{ "code": ..., "message": ..., "data": { "status": ... } }`；未匹配的 `/wp-json` 路径返回 JSON 的 `404 rest_no_route`，不会渲染站点 404 页面。

### 7.2 用户 `/wp/v2/users`

*   本 CMS 只有一个管理员账号，没有用户表。
*   `GET /wp-json/wp/v2/users` 返回**只含一个元素的数组**；`GET /wp-json/wp/v2/users/me` 返回**单个对象**。
*   用户对象仅含 `id`（恒为 1）、`name`、`slug`，没有 `roles`、`capabilities` 等字段。

### 7.3 媒体 `/wp/v2/media`

*   媒体库就是磁盘上的上传目录（`UPLOAD_DIR`，默认 `./uploads`），**没有数据库记录**。
*   因此 `id` 是「按文件名升序排列后的 1-based 序号」，**不是持久 ID**：删除或新增文件会导致其它文件的 id 变化。请勿长期保存该 id，需要引用图片时保存 `source_url`。
*   上传支持**两种格式**：
    *   `multipart/form-data`，文件放在 `file` 字段（`w.py` 使用的方式）；
    *   raw binary body + `Content-Disposition: attachment; filename="..."`（官方 WP 的方式，同时支持 `filename*=UTF-8''` 形式）。
*   单文件上限 10MB。文件名会被清洗，重名自动加后缀唯一化，因此响应中的文件名可能与上传时不同。
*   上传成功返回 `201` 与媒体对象（含 `source_url`）。未取到文件数据时返回 `400 rest_upload_no_data`。
*   `alt_text` 恒为空字符串，**不支持** `PATCH`/`POST` 更新媒体元数据，也**不支持** `DELETE`。
*   `GET` 支持 `mime_type`、`per_page`（1–100，默认 10）、`page` 参数，并返回 `X-WP-Total` / `X-WP-TotalPages`；超出末页返回空数组 `[]` 而非报错。

### 7.4 页面 `/wp/v2/pages` 与文章 `/wp/v2/posts`

*   本 CMS 只有「页面」一种内容类型。`/wp/v2/posts` 是 `/wp/v2/pages` 的**别名**，两个入口操作的是同一份数据，返回对象的 `type` 恒为 `page`。
*   读写的都是**默认语言**的翻译内容（默认语言在后台「语言管理」中设置）。其它语言的翻译只能在后台编辑，REST API 无法访问。
*   `status` 恒为 `publish`，`parent` 恒为 `0`。请求体中的 `status`、`parent` 等字段会被**接收但忽略**，不会报错——方便直接沿用面向 WP 编写的客户端代码。
*   `title` 和 `content` 同时提供 `raw` 与 `rendered`，两者**内容相同**（CMS 直接存储原始 HTML，没有短代码/区块渲染层）。`content.protected` 恒为 `false`。
*   `modified`（以及 `date`）为不带时区后缀的 `YYYY-MM-DDTHH:mm:ss`。任何一次更新都会刷新 `updated_at`，因此 `modified` 一定会变化，可用于增量同步判断。
*   支持的操作：`GET /pages`（列表，支持 `per_page` / `page`，带 `X-WP-Total` / `X-WP-TotalPages`）、`POST /pages`（创建，返回 `201`）、`GET /pages/<id>`、`POST /pages/<id>` 与 `PUT /pages/<id>`（更新，两者等价，只更新传入的字段）。**不支持** `DELETE`。
*   非数字 `id` 不会匹配路由，返回 `404 rest_no_route`；数字 id 不存在返回 `404 rest_post_invalid_id`。
*   创建时 `title` 为必填，缺失返回 `400 rest_missing_callback_param`。未提供 `slug` 时由 `title` 自动生成并唯一化。
*   `slug` 约束（违反时返回 `400`）：
    *   格式必须匹配 `^[a-z0-9]+(?:-[a-z0-9]+)*$`（小写字母、数字、连字符）；
    *   不能与已有页面重复，也不能是保留 slug（`admin`、`uploads`、`main.css`、`sitemap.xml`、`robots.txt`、`llms.txt`）；
    *   **不能与已启用的非默认语言代码冲突**（如 `en`、`ja`），否则会与前台 `/:lang` 路由撞车，更新时返回 `400 rest_slug_exists`。
*   `title` 与 `slug` 长度上限均为 **191 字符**（数据库列宽），超长返回 `400 rest_invalid_param`。

### 7.5 未实现的端点

以下 WordPress 功能本 CMS **没有**对应实现，请求这些路径会返回 `404 rest_no_route`：

*   媒体元数据更新与删除（`POST`/`PATCH`/`DELETE /media/<id>`）
*   草稿、私有、待审等非发布状态，以及修订版（`revisions`）、自动保存（`autosaves`）
*   分类与标签（`categories`、`tags`）、自定义字段/元数据（`meta`）
*   评论（`comments`）、菜单、主题、插件、区块等其余所有 WP 端点
*   多语言内容的读写（仅默认语言可通过 API 操作）
