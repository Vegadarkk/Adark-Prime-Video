#!/usr/bin/env node
// Serveur Adark Prime Video (sans dépendance) :
//  - sert l'interface compilée (web/dist) avec un cache long sur les fichiers versionnés ;
//  - relaie /jf/* vers Jellyfin (même origine : pas de CORS, flux vidéo et Range transmis tels quels).
// Variables : ADARK_PORT (8080), ADARK_HOST (0.0.0.0), JELLYFIN_URL (http://127.0.0.1:8096), ADARK_DIST.
import { createServer, request as httpRequest } from 'node:http'
import { request as httpsRequest } from 'node:https'
import { createReadStream, statSync } from 'node:fs'
import { extname, join, normalize, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = fileURLToPath(new URL('.', import.meta.url))
const PORT = Number(process.env.ADARK_PORT ?? 8080)
const HOST = process.env.ADARK_HOST ?? '0.0.0.0'
const JF = new URL(process.env.JELLYFIN_URL ?? 'http://127.0.0.1:8096')
const DIST = resolve(process.env.ADARK_DIST ?? join(here, '..', 'dist'))

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.woff2': 'font/woff2', '.woff': 'font/woff', '.mp4': 'video/mp4', '.txt': 'text/plain; charset=utf-8',
}
const SECURITY = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'same-origin',
  'X-Frame-Options': 'DENY',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'X-Robots-Tag': 'noindex, nofollow',
}
// Ces en-têtes ne doivent pas traverser un relais.
const HOP = new Set(['connection', 'keep-alive', 'proxy-connection', 'transfer-encoding', 'upgrade', 'te', 'trailer', 'proxy-authorization', 'proxy-authenticate'])

function proxy(req, res) {
  const path = req.url.replace(/^\/jf/, '') || '/'
  const headers = {}
  for (const [k, v] of Object.entries(req.headers)) if (!HOP.has(k)) headers[k] = v
  headers.host = JF.host
  const ip = req.socket.remoteAddress ?? ''
  headers['x-forwarded-for'] = req.headers['x-forwarded-for'] ? `${req.headers['x-forwarded-for']}, ${ip}` : ip
  headers['x-forwarded-proto'] = req.headers['x-forwarded-proto'] ?? (req.socket.encrypted ? 'https' : 'http')
  headers['x-forwarded-host'] = req.headers['x-forwarded-host'] ?? req.headers.host ?? ''
  const send = JF.protocol === 'https:' ? httpsRequest : httpRequest
  const up = send({ hostname: JF.hostname, port: JF.port || (JF.protocol === 'https:' ? 443 : 80), method: req.method, path, headers }, (r) => {
    const out = {}
    for (const [k, v] of Object.entries(r.headers)) if (!HOP.has(k)) out[k] = v
    res.writeHead(r.statusCode ?? 502, out)
    r.pipe(res)
  })
  up.on('error', () => {
    if (!res.headersSent) res.writeHead(502, { 'Content-Type': 'application/json' })
    res.end(JSON.stringify({ error: 'Jellyfin injoignable' }))
  })
  req.pipe(up)
  res.on('close', () => up.destroy())
}

function sendFile(req, res, file, cache) {
  let st
  try { st = statSync(file) } catch { return false }
  if (!st.isFile()) return false
  const type = TYPES[extname(file).toLowerCase()] ?? 'application/octet-stream'
  const etag = `W/"${st.size.toString(16)}-${st.mtimeMs.toString(16)}"`
  const head = { ...SECURITY, 'Content-Type': type, 'Cache-Control': cache, ETag: etag, 'Accept-Ranges': 'bytes', 'Last-Modified': st.mtime.toUTCString() }
  if (req.headers['if-none-match'] === etag) { res.writeHead(304, head); res.end(); return true }
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? '')
  if (range && (range[1] || range[2])) {
    let start = range[1] ? Number(range[1]) : st.size - Number(range[2])
    let end = range[1] && range[2] ? Number(range[2]) : st.size - 1
    start = Math.max(0, start); end = Math.min(end, st.size - 1)
    if (start > end) { res.writeHead(416, { 'Content-Range': `bytes */${st.size}` }); res.end(); return true }
    res.writeHead(206, { ...head, 'Content-Range': `bytes ${start}-${end}/${st.size}`, 'Content-Length': end - start + 1 })
    if (req.method === 'HEAD') res.end(); else createReadStream(file, { start, end }).pipe(res)
    return true
  }
  res.writeHead(200, { ...head, 'Content-Length': st.size })
  if (req.method === 'HEAD') res.end(); else createReadStream(file).pipe(res)
  return true
}

const server = createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://x')
  if (url.pathname === '/jf' || url.pathname.startsWith('/jf/')) return proxy(req, res)
  if (url.pathname === '/healthz') { res.writeHead(200, { 'Content-Type': 'text/plain' }); return res.end('ok') }
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end() }

  let rel
  try { rel = normalize(decodeURIComponent(url.pathname)).replace(/^([/\\])+/, '') } catch { res.writeHead(400); return res.end() }
  const file = resolve(DIST, rel)
  if (file !== DIST && !file.startsWith(DIST + sep)) { res.writeHead(403); return res.end() }

  const immutable = rel.startsWith('assets' + sep) || rel.startsWith('assets/')
  const cache = immutable ? 'public, max-age=31536000, immutable' : rel === 'sw.js' ? 'no-cache' : 'public, max-age=3600'
  if (rel && sendFile(req, res, file, cache)) return
  // Application monopage : toute autre route renvoie index.html.
  if (!sendFile(req, res, join(DIST, 'index.html'), 'no-cache')) {
    res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' })
    res.end("Interface non compilée : lancez « npm run build » dans le dossier web.")
  }
})
server.requestTimeout = 0 // flux vidéo longs
server.listen(PORT, HOST, () => {
  console.log(`Adark Prime Video : http://${HOST === '0.0.0.0' ? 'localhost' : HOST}:${PORT}  (Jellyfin : ${JF.origin})`)
})
