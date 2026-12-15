FROM node:22-alpine
WORKDIR /app
COPY games/naghash/server.cjs games/naghash/index.html games/naghash/game.css games/naghash/game.js games/naghash/cat.svg games/naghash/
COPY games/spy/wwwroot/vendor/qrcode.js games/spy/wwwroot/vendor/qrcode.js
COPY games/spy/wwwroot/fonts/vazirmatn/ games/spy/wwwroot/fonts/vazirmatn/
USER node
EXPOSE 4192
CMD ["node", "games/naghash/server.cjs"]
