const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.resolve(__dirname, '..');
const PORT = Number(process.env.PORT) || 3000;

const CONTENT_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.pdf': 'application/pdf',
  '.txt': 'text/plain; charset=utf-8',
  '.woff2': 'font/woff2',
};

// Dotfiles (.env*, .git) and node_modules are never served, so local
// credentials cannot leak through the dev server.
function isBlockedSegment(segment) {
  return segment.startsWith('.') || segment.toLowerCase() === 'node_modules';
}

function resolveRequestPath(requestUrl) {
  const pathname = decodeURIComponent(new URL(requestUrl, 'http://localhost').pathname);
  const segments = pathname.split(/[\\/]+/).filter(Boolean);
  if (segments.some(isBlockedSegment)) return null;

  const filePath = path.resolve(ROOT, ...segments);
  const isInsideRoot = filePath === ROOT || filePath.startsWith(ROOT + path.sep);
  return isInsideRoot ? filePath : null;
}

function findFile(filePath) {
  let stats = fs.statSync(filePath);
  if (stats.isDirectory()) {
    filePath = path.join(filePath, 'index.html');
    stats = fs.statSync(filePath);
  }
  return stats.isFile() ? { filePath, size: stats.size } : null;
}

function sendText(response, statusCode, message) {
  response.writeHead(statusCode, { 'Content-Type': 'text/plain; charset=utf-8' });
  response.end(message);
}

const server = http.createServer((request, response) => {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    sendText(response, 405, 'Method not allowed');
    return;
  }

  let file = null;
  try {
    const requestedPath = resolveRequestPath(request.url);
    file = requestedPath ? findFile(requestedPath) : null;
  } catch {
    file = null;
  }

  if (!file) {
    sendText(response, 404, 'Not found');
    return;
  }

  response.writeHead(200, {
    'Content-Type': CONTENT_TYPES[path.extname(file.filePath).toLowerCase()] || 'application/octet-stream',
    'Content-Length': file.size,
    'Cache-Control': 'no-cache',
  });

  if (request.method === 'HEAD') {
    response.end();
    return;
  }

  fs.createReadStream(file.filePath)
    .on('error', () => response.destroy())
    .pipe(response);
});

server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`El puerto ${PORT} ya está en uso. Define otro con la variable PORT.`);
  } else {
    console.error(error.message);
  }
  process.exit(1);
});

server.listen(PORT, () => {
  console.log(`Control de gastos disponible en http://localhost:${PORT}`);
});
