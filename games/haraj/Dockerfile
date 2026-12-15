FROM node:20-alpine
WORKDIR /app
COPY games/spy/wwwroot/vendor/qrcode.js games/spy/wwwroot/vendor/
COPY games/spy/wwwroot/fonts/vazirmatn/ games/spy/wwwroot/fonts/vazirmatn/
COPY games/haraj/ games/haraj/
USER node
ENV PORT=4195
EXPOSE 4195
CMD ["node", "games/haraj/server.cjs"]
