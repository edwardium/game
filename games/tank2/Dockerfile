FROM node:22-alpine
WORKDIR /app
COPY games/spy/wwwroot/vendor/qrcode.js games/spy/wwwroot/vendor/
COPY games/spy/wwwroot/fonts/vazirmatn/ games/spy/wwwroot/fonts/vazirmatn/
COPY games/tank/vendor/ws/ games/tank/vendor/ws/
COPY games/tank2/ games/tank2/
USER node
ENV PORT=4198
EXPOSE 4198
CMD ["node", "games/tank2/server.cjs"]
