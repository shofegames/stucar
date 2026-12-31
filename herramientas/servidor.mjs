// Servidor local para probar el juego: node herramientas/servidor.mjs
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = normalize(fileURLToPath(new URL('..', import.meta.url)));
const tipos = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.glb': 'model/gltf-binary' };
createServer(async (req, res) => {
  try {
    const ruta = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const archivo = normalize(join(raiz, ruta.endsWith('/') ? ruta + 'index.html' : ruta));
    if (!archivo.startsWith(raiz) || archivo.includes(sep + '.')) throw new Error('fuera');
    const datos = await readFile(archivo);
    res.writeHead(200, { 'Content-Type': tipos[extname(archivo)] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(datos);
  } catch {
    res.writeHead(404).end('No encontrado');
  }
}).listen(8123, '127.0.0.1', () => console.log('http://localhost:8123'));
