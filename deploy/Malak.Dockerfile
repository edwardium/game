FROM node:22-alpine
WORKDIR /app
COPY games/malak-bashi games/malak-bashi
COPY games/spy/wwwroot/vendor/qrcode.js games/spy/wwwroot/vendor/qrcode.js
COPY games/spy/wwwroot/fonts games/spy/wwwroot/fonts
USER node
CMD ["node", "games/malak-bashi/server.cjs"]
