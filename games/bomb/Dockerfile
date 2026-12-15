FROM node:22-alpine
WORKDIR /app
COPY games/bomb/ games/bomb/
COPY games/spy/wwwroot/vendor/qrcode.js games/spy/wwwroot/vendor/
COPY games/spy/wwwroot/fonts/vazirmatn/files/vazirmatn-arabic-wght-normal.woff2 games/spy/wwwroot/fonts/vazirmatn/files/
USER node
EXPOSE 4193
CMD ["node", "games/bomb/server.cjs"]
