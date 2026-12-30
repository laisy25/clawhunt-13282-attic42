import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.txt': 'text/plain; charset=utf-8',
};

export async function startServer(root = 'dist', port = 4318) {
  const rootDir = resolve(root);
  const server = createServer(async (req, res) => {
    try {
      const requestPath = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname);
      const relative = requestPath === '/' ? 'index.html' : requestPath.replace(/^\/+/, '');
      const file = normalize(join(rootDir, relative));
      if (!file.startsWith(rootDir + sep) && file !== rootDir) {
        res.writeHead(403).end('Forbidden');
        return;
      }
      let finalFile = file;
      try {
        const info = await stat(finalFile);
        if (info.isDirectory()) finalFile = join(finalFile, 'index.html');
      } catch {
        finalFile = join(rootDir, 'index.html');
      }
      const body = await readFile(finalFile);
      res.writeHead(200, {
        'Content-Type': MIME[extname(finalFile).toLowerCase()] || 'application/octet-stream',
        'Cache-Control': 'no-cache',
      });
      res.end(body);
    } catch (error) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' }).end(`Server error: ${error.message}`);
    }
  });

  await new Promise((resolvePromise, reject) => {
    server.once('error', reject);
    server.listen(port, '127.0.0.1', resolvePromise);
  });
  return {
    server,
    url: `http://127.0.0.1:${port}/`,
    close: () => new Promise((resolvePromise) => server.close(resolvePromise)),
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const port = Number(process.argv[2] || 4318);
  const root = process.argv[3] || 'dist';
  const instance = await startServer(root, port);
  console.log(`serving ${resolve(root)} at ${instance.url}`);
}
