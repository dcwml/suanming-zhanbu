const express = require('express');
const router = express.Router();
const config = require('../../config');

function userObject() {
  return { id: 1, name: config.admin.username, slug: config.admin.username };
}

router.get('/', (req, res) => { res.json([userObject()]); });
router.get('/me', (req, res) => { res.json(userObject()); });

module.exports = router;
