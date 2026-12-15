FROM node:22-alpine
WORKDIR /app
COPY games/spy/wwwroot/vendor/qrcode.js games/spy/wwwroot/vendor/
COPY games/spy/wwwroot/fonts/vazirmatn/ games/spy/wwwroot/fonts/vazirmatn/
COPY games/tank/vendor/ games/tank/vendor/
COPY arcade/ arcade/
COPY deploy/arcade.jpg deploy/arcade.jpg
COPY games/drift/rules.cjs games/drift/
COPY games/kooche/rules.cjs games/kooche/
COPY games/last/rules.cjs games/last/
COPY games/kebab/rules.cjs games/kebab/
COPY games/neon/rules.cjs games/neon/
COPY games/express/rules.cjs games/express/
COPY games/beat/rules.cjs games/beat/
COPY games/build/rules.cjs games/build/
COPY games/taxi/rules.cjs games/taxi/
COPY games/dub/rules.cjs games/dub/
COPY games/express/server.cjs games/express/
USER node
ENV PORT=4215
EXPOSE 4215
CMD ["node","games/express/server.cjs"]
