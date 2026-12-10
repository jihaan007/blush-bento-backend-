// Copyright (c) 2026 BLUSH Unisex Salon & Bento Brew Café. All rights reserved.
// Unified async repository facade: uses Supabase PostgreSQL when configured, or local JSON file store otherwise.
const config = require('../config');
const store = config.supabase.enabled ? require('./supabaseStore') : require('./fileStore');
module.exports = store;
