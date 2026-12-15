const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { spawn, execFileSync } = require('node:child_process');
const { setTimeout: delay } = require('node:timers/promises');
const root = path.resolve(__dirname, '..');
const { games } = require('../release.json');
// Run a new game and a separate menu while the main launcher has active tables.
const only = process.argv.find(arg => arg.startsWith('--only='))?.slice(7);
const hubPort = only ? 4201 : 4200;
const servers = {
  tank2: () => require('../games/tank2/server.cjs').createServer(hubPort),
  tank: () => require('../games/tank/server.cjs').createServer(),
  ghazi: () => require('../games/ghazi/server.cjs'),
  naghash: () => require('../games/naghash/server.cjs'),
  bomb: () => require('../games/bomb/server.cjs').createServer(),
  mission: () => require('../games/mission/server.cjs'),
  haraj: () => require('../games/haraj/server.cjs').makeServer(),
  battle: () => require('../games/battle/server.cjs').createServer()
};
// The standalone Spy port differs from its container port.
const collection = games.map(g => g.id === 'spy' ? {...g, port: 5188} : g);
const routes = Object.fromEntries(collection.map(game => [game.prefix || game.digits, [game.port, game.query]]));
const links = collection.map(game => {
  const title = game.name.replaceAll('&', '&amp;').replaceAll('<', '&lt;');
  return '<a data-game="' + game.id + '" data-port="' + game.port + '">' + title + '</a>';
});
const html = () => fs.readFileSync(path.join(root, 'deploy/hub.html'), 'utf8')
  .replace('<!--games-->', links.join(''))
  .replace('/*routes*/{}', JSON.stringify(routes));
const assets = new Map([
  ['/thinking.jpg',['image/jpeg',fs.readFileSync(path.join(root,'deploy/thinking.jpg'))]],
  ['/arcade.jpg',['image/jpeg',fs.readFileSync(path.join(root,'deploy/arcade.jpg'))]],
  ['/hub.css', ['text/css; charset=utf-8', () => fs.readFileSync(path.join(root, 'deploy/hub.css'))]],
  ['/hub.js', ['text/javascript; charset=utf-8', () => fs.readFileSync(path.join(root, 'deploy/hub.js'))]],
  ['/spy-banner.jpg', ['image/jpeg', fs.readFileSync(path.join(root, 'deploy/spy-banner.jpg'))]],
  ['/malak-banner.jpg', ['image/jpeg', fs.readFileSync(path.join(root, 'deploy/malak-banner.jpg'))]],
  ['/wind.jpg', ['image/jpeg', fs.readFileSync(path.join(root, 'games/tank2/wind.jpg'))]],
  ['/island.jpg', ['image/jpeg', fs.readFileSync(path.join(root, 'games/tank/island.jpg'))]],
  ['/', ['text/html; charset=utf-8', html]],
  ['/covers.jpg', ['image/jpeg', fs.readFileSync(path.join(root, 'deploy/covers.jpg'))]],
  ['/classics.jpg', ['image/jpeg', fs.readFileSync(path.join(root, 'deploy/classics.jpg'))]],
  ['/font.woff2', ['font/woff2', fs.readFileSync(path.join(root, 'games/spy/wwwroot/fonts/vazirmatn/files/vazirmatn-arabic-wght-normal.woff2'))]]
]);
const hub = http.createServer((request, response) => {
  const asset = assets.get(request.url.split('?')[0]);
  if (!asset) {
    response.writeHead(404);
    response.end();
    return;
  }
  response.writeHead(200, {'Content-Type': asset[0], 'Cache-Control': 'no-cache'});
  response.end(typeof asset[1] === 'function' ? asset[1]() : asset[1]);
});
function listen(server, port) {
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, '0.0.0.0', () => {
      server.off('error', reject);
      resolve();
    });
  });
}
const children = new Set();
process.on('exit', () => { for (const child of children) child.kill(); });
process.on('SIGINT', () => process.exit(0));
process.on('SIGTERM', () => process.exit(0));
async function startClassic(game) {
  const {id, port, folder} = game;
  const cwd = path.join(root, 'games', folder);
  const spy = id === 'spy';
  if (spy) {
    execFileSync('dotnet', ['build', 'Spy.csproj', '-p:PublicHosting=true', '--nologo', '-v:q'],
      {cwd, stdio: 'inherit', windowsHide: true});
  }
  const child = spawn(spy ? 'dotnet' : process.execPath,
    spy ? ['bin/Debug/net10.0/Spy.dll', '--urls', 'http://0.0.0.0:' + port] : ['server.cjs'],
    {cwd, stdio: 'inherit', windowsHide: true, env: {...process.env, PORT: String(port), DORHAMI_HUB: '1'}});
  children.add(child);
  child.once('error', err => { console.error(err.message); process.exit(1); });
  child.once('exit', () => {
    children.delete(child);
    console.error(id + ' stopped on port ' + port);
    process.exit(1);
  });
  for (let i = 0; i < 80; i++) {
    await delay(150);
    const response = await fetch('http://127.0.0.1:' + port + (spy ? '/packs' : '/'),
      {signal: AbortSignal.timeout(1000)}).catch(() => null);
    if (response?.ok) {
      await response.body.cancel();
      return;
    }
  }
  throw new Error(id + ' failed to start');
}
async function start() {
  if (only && !collection.some(game => game.id === only)) throw new Error('Unknown game: ' + only);
  for (const game of collection) {
    if (only && only !== game.id) continue;
    if (game.id === 'spy' || game.id === 'malak') await startClassic(game);
    else if(game.prefix) await listen(require('../games/'+game.folder+'/server.cjs').createServer(hubPort),game.port);
    else await listen(servers[game.id](), game.port);
  }
  await listen(hub, hubPort);
  console.log('Dorhami: http://localhost:' + hubPort);
}
start().catch(error => {
  console.error(error.message);
  process.exit(1);
});
