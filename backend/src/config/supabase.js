const { createClient } = require('@supabase/supabase-js');
const { env } = require('./env');

let supabaseInstance = null;

function getSupabaseClient() {
  if (supabaseInstance) {
    return supabaseInstance;
  }
  if (!env.supabaseUrl || !env.supabaseServiceRoleKey) {
    const err = new Error(
      'Supabase is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in backend/.env.'
    );
    err.statusCode = 500;
    throw err;
  }
  supabaseInstance = createClient(env.supabaseUrl, env.supabaseServiceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  });
  return supabaseInstance;
}

function setSupabaseClientForTesting(client) {
  supabaseInstance = client;
}

module.exports = {
  getSupabaseClient,
  setSupabaseClientForTesting,
};

