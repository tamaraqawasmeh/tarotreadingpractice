// Supabase settings for sign-in. The publishable (anon) key is meant to be public:
// row-level security in supabase/schema.sql keeps each account's data private.
// Never put the secret / service_role key here.
// In Docker, SUPABASE_URL and SUPABASE_ANON_KEY from .env override these at start-up.
window.TAROT_CONFIG = {
  supabaseUrl: 'https://htwuqinigvdnufyjjzcp.supabase.co',
  supabaseAnonKey: 'sb_publishable_SKrEOdO7fZcVvab6S4SaSQ_m_AyJuhU',
};
