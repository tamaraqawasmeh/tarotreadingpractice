#!/bin/sh
# Write app/config.js from SUPABASE_URL and SUPABASE_ANON_KEY when the container starts.
set -e
# also accept the Next.js-style names Supabase shows in its dashboard
SUPABASE_URL="${SUPABASE_URL:-$NEXT_PUBLIC_SUPABASE_URL}"
SUPABASE_ANON_KEY="${SUPABASE_ANON_KEY:-${NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY:-$NEXT_PUBLIC_SUPABASE_ANON_KEY}}"
OUT=/usr/share/nginx/html/config.js
if [ -n "$SUPABASE_URL" ] && [ -n "$SUPABASE_ANON_KEY" ]; then
  esc() { printf '%s' "$1" | sed 's/\\/\\\\/g; s/"/\\"/g'; }
  printf 'window.TAROT_CONFIG = { supabaseUrl: "%s", supabaseAnonKey: "%s" };\n' "$(esc "$SUPABASE_URL")" "$(esc "$SUPABASE_ANON_KEY")" > "$OUT"
  echo "tarot: sign-in enabled for $SUPABASE_URL"
else
  echo "tarot: using the Supabase settings in config.js"
fi
