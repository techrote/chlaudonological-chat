import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { appendFileSync, mkdirSync, readFileSync, realpathSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, resolve, relative, isAbsolute } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { admission } from './admission.mjs';
import { messageQueue, RequestError } from './queue.mjs';

const host = '127.0.0.1';
const page = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
function outsideCheckout(file) {
  const root = realpathSync(fileURLToPath(new URL('../', import.meta.url)));
  const rel = relative(root, file);
  if (!rel || (!rel.startsWith('..' + processSeparator()) && rel !== '..' && !isAbsolute(rel)))
    throw new Error('Scratchpad and provenance must be outside the checkout: ' + file);
}
function processSeparator() { return process.platform === 'win32' ? '\\' : '/'; }
function prepareFile(file) {
  file = resolve(file);
  outsideCheckout(file);
  mkdirSync(dirname(file), { recursive: true });
  outsideCheckout(resolve(realpathSync(dirname(file)), file.split(/[\\/]/).at(-1)));
  appendFileSync(file, '');
  file = realpathSync(file);
  outsideCheckout(file);
  return file;
}
async function body(req) {
  let raw = '';
  for await (const part of req.setEncoding('utf8')) raw += part;
  try {
    const parsed = JSON.parse(raw || '{}');
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) throw Error();
    return parsed;
  } catch { throw new RequestError(400, 'expected a JSON object'); }
}
function json(res, status, value) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(value));
}
export function createBroker({
  scratchpad = resolve(homedir(), '.chlaudo', 'scratchpad.md'),
  logPath = resolve(dirname(scratchpad), 'provenance.jsonl'),
  clock = Date.now, challengeTtlMs = 120_000, deliveryTimeoutMs = 30_000,
  sweepMs = 250
} = {}) {
  scratchpad = prepareFile(scratchpad);
  logPath = prepareFile(logPath);
  if (scratchpad === logPath) throw new Error('Use separate scratchpad and provenance files');
  const runId = randomUUID();
  const record = (event, fields) => appendFileSync(logPath, JSON.stringify({
    runId, at: new Date(clock()).toISOString(), event, ...fields
  }) + '\n', 'utf8');
  record('broker-started', {});
  const auth = admission(scratchpad, clock, challengeTtlMs, record);
  const queue = messageQueue({ clock, record, deliveryTimeoutMs });
  const server = createServer(async (req, res) => {
    try {
      const path = new URL(req.url, 'http://' + host).pathname;
      const method = req.method;
      if (method === 'GET' && path === '/') {
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
        return res.end(page);
      }
      if (method === 'POST' && path === '/challenge') return json(res, 200, auth.challenge());
      if (method === 'POST' && path === '/admit') {
        const result = auth.admit(await body(req));
        if (!result) throw new RequestError(403, 'write the fresh challenge line and verify before expiry');
        return json(res, 200, result);
      }
      const actor = auth.identify(req.headers.authorization);
      if (!actor) throw new RequestError(401, 'scratchpad admission required for this broker run');
      if (method === 'GET' && path === '/session') return json(res, 200, queue.session());
      if (method === 'GET' && path === '/messages') return json(res, 200, queue.list());
      if (method === 'POST' && path === '/messages') return json(res, 201, queue.submit(await body(req), actor));
      const match = /^\/messages\/([^/]+)$/.exec(path);
      if (match && method === 'PATCH') return json(res, 200, queue.edit(match[1], await body(req), actor));
      if (match && method === 'DELETE') return json(res, 200, queue.cancel(match[1], actor));
      if (method === 'POST' && path === '/adapter/attach') return json(res, 200, queue.attach(await body(req), actor));
      if (method === 'POST' && path === '/adapter/take') return json(res, 200, queue.take(await body(req), actor));
      if (method === 'POST' && path === '/adapter/outcome') return json(res, 200, queue.outcome(await body(req), actor));
      throw new RequestError(404, 'unknown endpoint');
    } catch (error) {
      if (!(error instanceof RequestError)) console.error(error);
      json(res, error instanceof RequestError ? error.status : 500,
        { error: error instanceof RequestError ? error.message : 'local operation failed; inspect broker console' });
    }
  });
  const timer = setInterval(() => {
    try { queue.sweep(); } catch (error) { console.error('Outcome expiry failed:', error); }
  }, sweepMs);
  timer.unref();
  server.on('close', () => clearInterval(timer));
  return {
    server, scratchpad, logPath, runId,
    listen(port = 8787) {
      return new Promise((ok, fail) => {
        server.once('error', fail);
        server.listen(port, host, () => {
          server.removeListener('error', fail);
          ok('http://' + host + ':' + server.address().port);
        });
      });
    }
  };
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const broker = createBroker({ scratchpad: process.env.CHLAUDO_SCRATCHPAD || undefined });
  console.log('Queue manager:', await broker.listen());
  console.log('Scratchpad:', broker.scratchpad);
  console.log('Provenance:', broker.logPath);
  console.log('In-memory queue; Ctrl+C stops the broker. No Claude delivery is installed.');
}
