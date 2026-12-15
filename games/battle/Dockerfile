FROM node:22-alpine
WORKDIR /app
COPY games/spy/wwwroot/vendor/qrcode.js games/spy/wwwroot/vendor/
COPY games/spy/wwwroot/fonts/vazirmatn/ games/spy/wwwroot/fonts/vazirmatn/
COPY games/battle/ games/battle/
USER node
ENV PORT=4196
EXPOSE 4196
CMD ["node", "games/battle/server.cjs"]
