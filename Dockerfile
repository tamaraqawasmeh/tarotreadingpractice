# Static build of the Holistic Tarot trainer served by nginx
FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY app/ /usr/share/nginx/html/
# fills config.js from SUPABASE_URL / SUPABASE_ANON_KEY at start-up (optional)
COPY docker/40-tarot-config.sh /docker-entrypoint.d/40-tarot-config.sh
# strip Windows line endings (Git can add them on checkout), which stop the script from running
RUN sed -i 's/\r$//' /docker-entrypoint.d/40-tarot-config.sh && chmod +x /docker-entrypoint.d/40-tarot-config.sh && chmod a+w /usr/share/nginx/html/config.js
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s CMD wget -qO- http://127.0.0.1:8080/ >/dev/null || exit 1
