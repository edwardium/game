FROM node:22-alpine
WORKDIR /app
COPY games/spy/wwwroot/vendor/qrcode.js games/spy/wwwroot/vendor/
COPY games/spy/wwwroot/fonts/vazirmatn/ games/spy/wwwroot/fonts/vazirmatn/
COPY games/tank/ games/tank/
USER node
ENV PORT=4197
EXPOSE 4197
CMD ["node", "games/tank/server.cjs"]
