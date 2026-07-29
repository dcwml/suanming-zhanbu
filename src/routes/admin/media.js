const express = require('express');
const router = express.Router();
const multer = require('multer');
const mediaService = require('../../services/mediaService');

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, mediaService.getUploadDir()),
  filename: (req, file, cb) => {
    let safe = mediaService.sanitizeFilename(file.originalname);
    safe = mediaService.uniqueFilename(safe);
    cb(null, safe);
  },
});
const upload = multer({ storage, limits: { fileSize: 20 * 1024 * 1024 } });

router.get('/', (req, res) => {
  res.render('admin/media', { files: mediaService.list(), error: null });
});

router.post('/upload', upload.single('file'), (req, res) => {
  if (!req.file) return res.status(400).render('admin/media', { files: mediaService.list(), error: '请选择文件' });
  res.redirect('/admin/media');
});

router.post('/delete', (req, res) => {
  try { mediaService.deleteFile(req.body.filename); res.redirect('/admin/media'); }
  catch (err) { res.status(400).send(err.message); }
});

module.exports = router;
