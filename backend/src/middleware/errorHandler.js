// Copyright (c) 2026 BLUSH Unisex Salon & Bento Brew Café. All rights reserved.
exports.ah = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);   // forward async errors
exports.notFound = (req, res) => (req.path.startsWith('/api/') ? res.status(404).json({ error: 'Not found' }) : res.status(404).send('Not found'));
// eslint-disable-next-line no-unused-vars
exports.errorHandler = (err, req, res, next) => {
  if (err.status) return res.status(err.status).json({ error: err.message, ...(err.blackout ? { blackout: true } : {}) });
  if (err.type === 'entity.too.large') return res.status(413).json({ error: 'Payload too large' });
  if (err instanceof SyntaxError) return res.status(400).json({ error: 'Invalid JSON' });
  console.error(err); res.status(500).json({ error: 'Server error' });
};
