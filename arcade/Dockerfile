FROM node:22-alpine
WORKDIR /app
COPY games/spy/wwwroot/vendor/qrcode.js games/spy/wwwroot/vendor/
COPY games/spy/wwwroot/fonts/vazirmatn/ games/spy/wwwroot/fonts/vazirmatn/
COPY games/tank/vendor/ games/tank/vendor/
COPY arcade/ arcade/
COPY deploy/arcade.jpg deploy/arcade.jpg
COPY deploy/thinking.jpg deploy/thinking.jpg
COPY games/drift/server.cjs games/drift/rules.cjs games/drift/
COPY games/kooche/server.cjs games/kooche/rules.cjs games/kooche/
COPY games/last/server.cjs games/last/rules.cjs games/last/
COPY games/kebab/server.cjs games/kebab/rules.cjs games/kebab/
COPY games/neon/server.cjs games/neon/rules.cjs games/neon/
COPY games/express/server.cjs games/express/rules.cjs games/express/
COPY games/beat/server.cjs games/beat/rules.cjs games/beat/
COPY games/build/server.cjs games/build/rules.cjs games/build/
COPY games/taxi/server.cjs games/taxi/rules.cjs games/taxi/
COPY games/dub/server.cjs games/dub/rules.cjs games/dub/
COPY games/mind/server.cjs games/mind/rules.cjs games/mind/
COPY games/midnight/server.cjs games/midnight/rules.cjs games/midnight/
COPY games/trust/server.cjs games/trust/rules.cjs games/trust/
COPY games/isles/server.cjs games/isles/rules.cjs games/isles/
COPY games/bluff/server.cjs games/bluff/rules.cjs games/bluff/
COPY games/vault/server.cjs games/vault/rules.cjs games/vault/
COPY games/court/server.cjs games/court/rules.cjs games/court/
COPY games/mosaic/server.cjs games/mosaic/rules.cjs games/mosaic/
COPY games/market/server.cjs games/market/rules.cjs games/market/
COPY games/architect/server.cjs games/architect/rules.cjs games/architect/
USER node
CMD ["node","games/mind/server.cjs"]
