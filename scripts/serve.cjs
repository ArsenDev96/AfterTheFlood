// Serves dist/ on http://localhost:8080 for local play. No dependencies.
// Usage: node scripts/serve.cjs [--port 8080] [--open] [--lan]
// By default only this computer can connect. --lan also listens on the local network so
// a phone on the same Wi-Fi can open the printed http://<this-PC>:<port>/ address.
'use strict';
const http = require('node:http');
const {readFile} = require('node:fs/promises');
const {resolve, extname, sep} = require('node:path');
const {exec} = require('node:child_process');
const {networkInterfaces} = require('node:os');

const root = resolve(__dirname, '../dist');
const args = process.argv.slice(2);
const portIndex = args.indexOf('--port');
const port = Number(portIndex >= 0 ? args[portIndex + 1] : process.env.PORT) || 8080;
const lan = args.includes('--lan');
// IPv4 addresses of this computer on its local networks, Wi-Fi and Ethernet first;
// adapters made by WSL, Hyper-V, VMware or VirtualBox are marked as virtual.
const virtualAdapter = /vEthernet|WSL|Hyper-V|VMware|VirtualBox|vboxnet|docker|Loopback|Bluetooth/i;
const lanAddresses = () => Object.entries(networkInterfaces())
  .flatMap(([name, nets]) => (nets ?? [])
    .filter(net => (net.family === 'IPv4' || net.family === 4) && !net.internal)
    .map(net => ({name, address:net.address, virtual:virtualAdapter.test(name)})))
  .sort((a, b) => a.virtual - b.virtual);
const types = {
  '.html':'text/html; charset=utf-8', '.js':'text/javascript; charset=utf-8',
  '.css':'text/css; charset=utf-8', '.png':'image/png', '.webp':'image/webp',
  '.webmanifest':'application/manifest+json', '.json':'application/json', '.svg':'image/svg+xml'
};

http.createServer(async (request, response) => {
  let path;
  try { path = decodeURIComponent(new URL(request.url, 'http://localhost').pathname); }
  catch { response.writeHead(400).end(); return; }
  if (path.endsWith('/')) path += 'index.html';
  const file = resolve(root, '.' + path);
  if (file !== root && !file.startsWith(root + sep)) { response.writeHead(403).end(); return; }
  try {
    const body = await readFile(file);
    response.writeHead(200, {'Content-Type':types[extname(file)] ?? 'application/octet-stream', 'Cache-Control':'no-cache'});
    response.end(body);
  } catch {
    response.writeHead(404, {'Content-Type':'text/plain'}).end('Not found');
  }
}).on('error', error => {
  console.error(error.code === 'EADDRINUSE' ? `Port ${port} is already in use. Try --port 8081.` : error.message);
  process.exit(1);
}).listen(port, lan ? '0.0.0.0' : '127.0.0.1', () => {
  const url = `http://localhost:${port}/`;
  console.log(`After the Flood: ${url}  (Ctrl+C to stop)`);
  if (lan) {
    const addresses = lanAddresses();
    if (addresses.length) {
      console.log('On a phone on the same Wi-Fi, open:');
      for (const {name, address, virtual} of addresses)
        console.log(`  http://${address}:${port}/   (${name}${virtual ? ', virtual adapter: not your Wi-Fi' : ''})`);
      console.log('If the phone cannot connect, allow Node.js on Private networks when Windows Firewall asks.');
    } else console.log('No local network address found: is this computer on Wi-Fi or Ethernet?');
  } else console.log('Only this computer can connect. Add --lan to play from a phone on the same Wi-Fi.');
  if (args.includes('--open')) {
    const command = process.platform === 'win32' ? `start "" "${url}"`
      : process.platform === 'darwin' ? `open "${url}"` : `xdg-open "${url}"`;
    exec(command);
  }
});
