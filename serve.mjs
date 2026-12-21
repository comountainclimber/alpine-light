// Keep the local preview limited to the demo, even when started in another folder.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
const port = Number(process.env.PORT || 4178);
const host = '127.0.0.1';
createServer(async (req, res) => {
  if (!['/', '/index.html'].includes(req.url.split('?')[0])) {
    res.writeHead(404).end();
    return;
  }
  const html = await readFile(new URL('index.html', import.meta.url));
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(html);
}).listen(port, host, () => console.log('Alpine Light running at http://' + host + ':' + port));
