// Copyright (c) 2026 BLUSH Unisex Salon & Bento Brew Café. All rights reserved.
// Small purpose-scoped HMAC signer for links sent by email (feedback, future claim links).
const crypto = require('crypto');
const config = require('../config');

const mac = (scope, id) => crypto.createHmac('sha256', config.feedbackSecret).update(`${scope}:${id}`).digest('hex');
const safeEqual = (a, b) => {
  const x = Buffer.from(String(a || '')), y = Buffer.from(String(b || ''));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};
const feedbackToken = id => mac('feedback', id);
const verifyFeedbackToken = (id, token) => Boolean(id && token) && safeEqual(feedbackToken(id), token);

module.exports = { feedbackToken, verifyFeedbackToken, safeEqual };
