FROM node:20-alpine
WORKDIR /app
COPY games/spy/wwwroot/vendor/qrcode.js games/spy/wwwroot/vendor/
COPY games/spy/wwwroot/fonts/vazirmatn/ games/spy/wwwroot/fonts/vazirmatn/
COPY games/ghazi/ games/ghazi/
USER node
EXPOSE 4191
CMD ["node", "games/ghazi/server.cjs"]
