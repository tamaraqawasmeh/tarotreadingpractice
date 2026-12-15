#!/bin/sh
# Write app/config.js from SUPABASE_URL and SUPABASE_ANON_KEY when the container starts.
set -e
OUT=/usr/share/nginx/html/config.js
if [ -n "$SUPABASE_URL" ] && [ -n "$SUPABASE_ANON_KEY" ]; then
  esc() { printf '%s' "$1" | sed 's/\\/\\\\/g; s/"/\\"/g'; }
  printf 'window.TAROT_CONFIG = { supabaseUrl: "%s", supabaseAnonKey: "%s" };\n' "$(esc "$SUPABASE_URL")" "$(esc "$SUPABASE_ANON_KEY")" > "$OUT"
  echo "tarot: sign-in enabled for $SUPABASE_URL"
else
  echo "tarot: SUPABASE_URL / SUPABASE_ANON_KEY not set, running without accounts"
fi
