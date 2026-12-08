// The smoke's network for Playwright's WebKit. There, any request route (context.route) leaves the
// requests of web workers hanging, and Pixi loads every texture in a worker, so the page never gets
// past its loading bar. So in WebKit the browser goes through this proxy instead: it opens each
// HTTPS tunnel itself (a throwaway self-signed certificate, made by openssl per smoke; the context
// ignores HTTPS errors) and hands every request to the smoke's own route handler as a small stand-in
// for Playwright's Route, so the backend, the fake SDKs and the outside hosts are answered as in
// Chrome. Plain HTTP to the page's own origin goes straight through.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { createServer, request as httpRequest } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { TLSSocket } from 'node:tls';

/** openssl: on the PATH (Linux, macOS, Git Bash), else the one Git for Windows ships. */
function openssl() {
  try {
    execFileSync('openssl', ['version'], { stdio: 'ignore' });
    return 'openssl';
  } catch {
    const git = execFileSync('git', ['--exec-path'], { encoding: 'utf8' }).trim();
    const found = [join(git, '..', '..', 'bin', 'openssl.exe'), join(git, '..', '..', '..', 'usr', 'bin', 'openssl.exe')].find(existsSync);
    if (!found) throw new Error("the WebKit smoke needs openssl (for its proxy's certificate)");
    return found;
  }
}

/** A key and certificate good for a day, thrown away at once. */
function certificate() {
  const dir = mkdtempSync(join(tmpdir(), 'smoke-cert-'));
  try {
    execFileSync(openssl(), ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1', '-subj', '/CN=smoke.invalid', '-keyout',
      join(dir, 'key.pem'), '-out', join(dir, 'cert.pem')], { stdio: 'ignore' });
    return { key: readFileSync(join(dir, 'key.pem')), cert: readFileSync(join(dir, 'cert.pem')) };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

let shared = null;

/** Reads a request's body whole. */
const bodyOf = (req) => new Promise((done) => {
  const parts = [];
  req.on('data', (p) => parts.push(p));
  req.on('end', () => done(Buffer.concat(parts)));
});

/** Playwright's Route, as much of it as the smoke's handlers use. */
function routeFor(req, res, url, body) {
  const request = {
    url: () => url,
    method: () => req.method,
    postData: () => (body.length ? body.toString('utf8') : null),
    postDataJSON: () => JSON.parse(body.toString('utf8')),
    allHeaders: () => Promise.resolve({ ...req.headers }),
    headers: () => ({ ...req.headers }),
  };
  return {
    request: () => request,
    fulfill: ({ status = 200, headers = {}, contentType, body: out = '' }) => {
      res.writeHead(status, { ...headers, ...(contentType ? { 'content-type': contentType } : {}),
        'content-length': Buffer.byteLength(out) });
      res.end(out);
      return Promise.resolve();
    },
    continue: async () => {
      const u = new URL(url);
      if (u.protocol !== 'http:') throw new Error(`the smoke's proxy only passes plain HTTP through: ${url}`);
      await new Promise((done) => {
        const up = httpRequest({ host: u.hostname, port: u.port, path: u.pathname + u.search, method: req.method, headers: req.headers },
          (r) => {
            res.writeHead(r.statusCode, r.headers);
            r.pipe(res).on('finish', done);
          });
        up.on('error', () => (res.destroy(), done()));
        up.end(body);
      });
    },
  };
}

/** A proxy for one smoke: every request it sees goes to `handle(route)`. Returns its address and close(). */
export async function proxy(handle) {
  shared ??= certificate();
  const serve = (secure) => async (req, res) => {
    const url = secure
      ? `https://${req.headers.host}${req.url}`
      : req.url.startsWith('http')
      ? req.url
      : `http://${req.headers.host}${req.url}`;
    try {
      await handle(routeFor(req, res, url, await bodyOf(req)));
    } catch (err) {
      if (!res.headersSent) res.writeHead(502).end(String(err?.message ?? err));
    }
  };
  // the tunnels' inner server: a CONNECT's socket, wrapped in TLS, is handed to it as a connection
  // idle sockets are kept for long: a socket the server drops just as the browser sends a POST on
  // it fails that POST (WebKit retries no POST), and close() below ends them all anyway
  const inner = createServer({ keepAliveTimeout: 120_000 }, (req, res) => void serve(true)(req, res));
  const outer = createServer({ keepAliveTimeout: 120_000 }, (req, res) => void serve(false)(req, res));
  const sockets = new Set();
  const track = (s) => (sockets.add(s), s.on('close', () => sockets.delete(s)));
  outer.on('connection', track);
  outer.on('connect', (req, socket, head) => {
    socket.write('HTTP/1.1 200 Connection Established\r\n\r\n');
    if (head?.length) socket.unshift(head);
    const tls = new TLSSocket(socket, { isServer: true, ...shared });
    tls.on('error', () => socket.destroy());
    track(tls);
    inner.emit('connection', tls);
  });
  await new Promise((done) => outer.listen(0, '127.0.0.1', done));
  return {
    server: `http://127.0.0.1:${outer.address().port}`,
    close: () => {
      for (const s of sockets) s.destroy();
      outer.close();
      inner.close();
    },
  };
}
