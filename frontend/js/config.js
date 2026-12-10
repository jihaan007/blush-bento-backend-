// Copyright (c) 2026 BLUSH Unisex Salon & Bento Brew Café. All rights reserved.
// Runtime frontend configuration for Vercel + GoDaddy domain deployment.
// Leave API_BASE empty ('') when served by the local Node server or proxied via Vercel rewrites.
// When the backend is hosted on a separate URL (e.g. https://blush-bento-api.vercel.app),
// set API_BASE to that URL with no trailing slash.
window.BLUSH_CONFIG = Object.assign({
  API_BASE: '',
}, window.BLUSH_CONFIG || {});
