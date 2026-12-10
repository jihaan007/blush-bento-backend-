// Copyright (c) 2026 BLUSH Unisex Salon & Bento Brew Café. All rights reserved.
// Supabase client factory (server-side service role for DB/Admin Auth + stateless anon client for signInWithPassword).
const { createClient } = require('@supabase/supabase-js');
const config = require('../config');

const CLIENT_OPTS = { auth: { autoRefreshToken: false, persistSession: false, detectSessionInUrl: false } };
let adminClient = null;

function getAdminClient() {
  if (!config.supabase.enabled) return null;
  if (!adminClient) {
    adminClient = createClient(config.supabase.url, config.supabase.serviceRoleKey, CLIENT_OPTS);
  }
  return adminClient;
}

function createAuthClient() {
  if (!config.supabase.enabled) return null;
  const key = config.supabase.anonKey || config.supabase.serviceRoleKey;
  return createClient(config.supabase.url, key, CLIENT_OPTS);
}

module.exports = { getAdminClient, createAuthClient };
