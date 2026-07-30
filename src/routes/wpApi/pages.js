const express = require('express');
const router = express.Router();
const pageService = require('../../services/pageService');
const languageService = require('../../services/languageService');
const { sendError, getBaseUrl } = require('./util');

function isoDate(value) {
  if (!value) return null;
  const d = value instanceof Date ? value : new Date(value);
  return d.toISOString().slice(0, 19);
}

// WP 风格页面对象：raw 与 rendered 相同（CMS 存原始 HTML）；status 固定 publish，parent 固定 0
function pageObject(page, translation, baseUrl) {
  const title = (translation && translation.title) || page.name;
  const content = (translation && translation.content) || '';
  return {
    id: page.id,
    date: isoDate(page.created_at),
    modified: isoDate(page.updated_at), // w.py pull/push 直接读取
    slug: page.slug,
    status: 'publish',
    type: 'page',
    link: baseUrl + '/' + page.slug,
    title: { raw: title, rendered: title },
    content: { raw: content, rendered: content, protected: false },
    parent: 0,
  };
}

function slugify(title) {
  return String(title).toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

async function slugExists(slug, excludeId) {
  const page = await pageService.getBySlug(slug);
  return !!(page && page.id !== excludeId);
}

async function uniqueSlug(base) {
  let slug = base;
  let n = 2;
  while (await slugExists(slug) || pageService.RESERVED_SLUGS.includes(slug)) {
    slug = base + '-' + n++;
  }
  return slug;
}

// Express 5 不支持 :id(\d+) 内联正则；非数字 id 用 next('route') 落入 404 rest_no_route
function requireNumericId(req, res, next) {
  if (!/^\d+$/.test(req.params.id)) return next('route');
  req.pageId = parseInt(req.params.id, 10);
  next();
}

async function loadPage(req, res) {
  const page = await pageService.getById(req.pageId);
  if (!page) { sendError(res, 404, 'rest_post_invalid_id', '页面 ID 不存在。'); return null; }
  return page;
}

router.get('/', async (req, res, next) => {
  try {
    const [baseUrl, defaultLang, pages] = await Promise.all([
      getBaseUrl(req), languageService.getDefault(), pageService.getAll(),
    ]);
    const perPage = Math.min(Math.max(parseInt(req.query.per_page, 10) || 10, 1), 100);
    const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
    res.set('X-WP-Total', String(pages.length));
    res.set('X-WP-TotalPages', String(Math.ceil(pages.length / perPage)));
    const slice = pages.slice((page - 1) * perPage, page * perPage);
    const result = [];
    for (const p of slice) {
      const tr = await pageService.getTranslation(p.id, defaultLang.lang_code);
      result.push(pageObject(p, tr, baseUrl));
    }
    res.json(result);
  } catch (err) { next(err); }
});

// 创建：status/parent 接收并忽略（spec 决策 4/10）
router.post('/', async (req, res, next) => {
  try {
    const { title, content } = req.body || {};
    let { slug } = req.body || {};
    if (!title || !String(title).trim()) {
      return sendError(res, 400, 'rest_missing_callback_param', '缺少必需参数：title。');
    }
    if (slug !== undefined && slug !== '') {
      slug = String(slug);
      if (!pageService.SLUG_PATTERN.test(slug)) {
        return sendError(res, 400, 'rest_invalid_param', 'slug 格式无效（小写字母/数字/连字符）。');
      }
      if (await slugExists(slug)) {
        return sendError(res, 400, 'rest_slug_exists', '该 slug 已存在。');
      }
    } else {
      slug = await uniqueSlug(slugify(title) || 'page');
    }
    const defaultLang = await languageService.getDefault();
    const id = await pageService.create({ slug, name: String(title) });
    await pageService.saveTranslation(id, defaultLang.lang_code, {
      content: content || '', title: String(title),
    });
    const page = await pageService.getById(id);
    const tr = await pageService.getTranslation(id, defaultLang.lang_code);
    res.status(201).json(pageObject(page, tr, await getBaseUrl(req)));
  } catch (err) { next(err); }
});

router.get('/:id', requireNumericId, async (req, res, next) => {
  try {
    const page = await loadPage(req, res);
    if (!page) return;
    const defaultLang = await languageService.getDefault();
    const tr = await pageService.getTranslation(page.id, defaultLang.lang_code);
    res.json(pageObject(page, tr, await getBaseUrl(req)));
  } catch (err) { next(err); }
});

// 更新：POST 与 PUT 等价（w.py push 用 POST）；只更新传入的字段
async function updatePage(req, res, next) {
  try {
    const page = await loadPage(req, res);
    if (!page) return;
    const { title, content } = req.body || {};
    let { slug } = req.body || {};
    if (slug !== undefined && slug !== page.slug) {
      slug = String(slug);
      if (!pageService.SLUG_PATTERN.test(slug)) {
        return sendError(res, 400, 'rest_invalid_param', 'slug 格式无效。');
      }
      if (await slugExists(slug, page.id) || pageService.RESERVED_SLUGS.includes(slug)) {
        return sendError(res, 400, 'rest_slug_exists', '该 slug 已存在。');
      }
    } else {
      slug = undefined;
    }
    const defaultLang = await languageService.getDefault();
    const existing = await pageService.getTranslation(page.id, defaultLang.lang_code);
    if (title !== undefined || content !== undefined) {
      await pageService.saveTranslation(page.id, defaultLang.lang_code, {
        content: content !== undefined ? content : (existing ? existing.content : ''),
        title: title !== undefined ? String(title) : (existing ? existing.title : page.name),
        description: existing ? existing.description : '',
        faq: existing && existing.faq ? JSON.stringify(existing.faq) : null,
      });
    }
    // 无论改了什么都 touch updated_at，保证 modified 变化（w.py 依赖）
    await pageService.updateBasic(page.id, {
      slug,
      name: title !== undefined ? String(title) : undefined,
    });
    const fresh = await pageService.getById(page.id);
    const tr = await pageService.getTranslation(page.id, defaultLang.lang_code);
    res.json(pageObject(fresh, tr, await getBaseUrl(req)));
  } catch (err) { next(err); }
}

router.post('/:id', requireNumericId, updatePage);
router.put('/:id', requireNumericId, updatePage);

module.exports = router;
