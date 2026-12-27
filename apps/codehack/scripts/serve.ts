// Serves dist/ with the headers planned for production. build/framework-aot is an optional second .NET build for comparisons.
import { createReadStream, existsSync, mkdirSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize } from 'node:path';

const root = 'dist';
const aotDir = 'build/framework-aot';
const port = Number(process.env['PORT'] ?? 4173);
const csp =
  "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
const types: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.wasm': 'application/wasm',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.webmanifest': 'application/manifest+json',
  '.woff2': 'font/woff2',
};

createServer((request, response) => {
  const asked = normalize(decodeURIComponent(new URL(request.url ?? '/', 'http://x').pathname));
  const path = asked === '/' ? '/index.html' : asked;

  if (request.method === 'POST' && path === '/measurements') {
    let body = '';
    request.on('data', (chunk: Buffer) => {
      body += chunk;
      if (body.length > 100_000) request.destroy();
    });
    request.on('end', () => {
      mkdirSync('measurements', { recursive: true });
      writeFileSync(`measurements/${Date.now()}.json`, body);
      response.writeHead(204).end();
    });
    return;
  }

  const file = path.startsWith('/_framework-aot/')
    ? join(aotDir, path.slice('/_framework-aot/'.length))
    : join(root, path);
  if (!existsSync(file) || !statSync(file).isFile()) {
    response.writeHead(404).end();
    return;
  }

  const accepted = String(request.headers['accept-encoding'] ?? '');
  const encoding = ([['br', '.br'], ['gzip', '.gz']] as const).find(
    ([name, suffix]) => accepted.includes(name) && existsSync(file + suffix),
  );
  const served = file + (encoding?.[1] ?? '');
  response.writeHead(200, {
    'Content-Type': types[extname(file)] ?? 'application/octet-stream',
    'Content-Length': statSync(served).size,
    'Content-Security-Policy': csp,
    'X-Content-Type-Options': 'nosniff',
    'Cache-Control': /\.[a-z0-9]{10}\.\w+$|\/assets\//.test(path) ? 'public, max-age=31536000, immutable' : 'no-cache',
    ...(encoding ? { 'Content-Encoding': encoding[0], Vary: 'Accept-Encoding' } : {}),
  });
  createReadStream(served).pipe(response);
}).listen(port, () => console.log(`http://localhost:${port}/`));
