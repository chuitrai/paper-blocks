FROM nginxinc/nginx-unprivileged:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY index.html style.css app.js api.js world.js intro.js /usr/share/nginx/html/
COPY assets /usr/share/nginx/html/assets
COPY papers /usr/share/nginx/html/papers
# fonts/ is optional; directory may contain only .gitkeep
COPY fonts /usr/share/nginx/html/fonts
# vendored three.js (MIT) so CSP does not need external script CDNs
COPY vendor /usr/share/nginx/html/vendor
EXPOSE 8080
