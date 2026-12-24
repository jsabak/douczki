import { createServer } from 'node:http';
import { readFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { join, extname, sep } from 'node:path';

const dist = fileURLToPath(new URL('../dist/', import.meta.url));
export async function serve(port, filename) {
  const files = new Set(
    (await readdir(dist, { recursive: true })).map((file) => '/' + file.split(sep).join('/')),
  );
  const types = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css',
    '.js': 'text/javascript',
    '.woff2': 'font/woff2',
    '.woff': 'font/woff',
    '.svg': 'image/svg+xml',
    '.mp3': 'audio/mpeg',
    '.md': 'text/plain; charset=utf-8',
    '.txt': 'text/plain; charset=utf-8',
  };
  const score = filename ? await readFile(filename) : null;
  const index = await readFile(join(dist, 'index.html'), 'utf8');
  const page = score
    ? index.replace('<head>', '<head><meta name="local-score" content="1">')
    : index;
  const server = createServer(async (req, res) => {
    const url = req.url.split('?')[0];
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; connect-src 'self' https:; font-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; object-src 'none'; style-src 'self' 'unsafe-inline'",
    );
    if (
      !['127.0.0.1:' + port, 'localhost:' + port].includes(req.headers.host) ||
      !['GET', 'HEAD'].includes(req.method)
    ) {
      res.writeHead(403).end();
      return;
    }
    try {
      if (url === '/' || url === '/index.html')
        res.writeHead(200, { 'Content-Type': types['.html'] }).end(page);
      else if (url === '/local.mscz' && score)
        res.writeHead(200, { 'Content-Type': 'application/octet-stream' }).end(score);
      else if (files.has(url) && types[extname(url)]) {
        const data = await readFile(join(dist, url));
        res.writeHead(200, { 'Content-Type': types[extname(url)] }).end(data);
      } else res.writeHead(404).end();
    } catch {
      res.writeHead(500).end();
    }
  });
  await new Promise((resolve, reject) =>
    server.once('error', reject).listen(port, '127.0.0.1', resolve),
  );
  return server;
}
if (import.meta.main) {
  const port = Number(process.env.PORT ?? 4173);
  await serve(port, process.argv[2]);
  console.log('Douczki · http://127.0.0.1:' + port);
}
