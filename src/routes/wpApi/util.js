const settingService = require('../../services/settingService');

function sendError(res, status, code, message) {
  res.status(status).json({ code, message, data: { status } });
}

async function getBaseUrl(req) {
  const domain = await settingService.getPrimaryDomain();
  if (domain) return 'https://' + domain;
  return (req.protocol || 'http') + '://' + req.get('host');
}

module.exports = { sendError, getBaseUrl };
