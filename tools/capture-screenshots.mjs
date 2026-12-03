// Takes the screenshots in screenshots/ from the game itself. It serves game/ on a local port, opens each
// ?shot= scene in a headless Chromium that is already on this machine, waits for the scene to say it is
// ready, and saves what the page shows. No packages needed: Node's own http, child_process and WebSocket.
//
//   node tools/capture-screenshots.mjs                 all four scenes
//   node tools/capture-screenshots.mjs race "seconds=21&seed=3" /tmp/try.jpg     one scene with overrides
//
// Set CHROME=/path/to/chrome if Chromium is somewhere else.

import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { readFile, writeFile, mkdtemp, rm, access } from 'node:fs/promises';
import { tmpdir, homedir } from 'node:os';
import { join, extname, normalize, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const GAME = join(ROOT, 'game');
// shots.json is the one list of screenshots: each file name and the ?shot= scene it is taken from.
const SHOTS = JSON.parse(await readFile(join(ROOT, 'shots.json'), 'utf8'))
  .map((shot) => [new URLSearchParams(shot.query).get('shot'), shot.name]);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
const WIDTH = 1280;
const HEIGHT = 800;

async function findChrome() {
  const candidates = [
    process.env.CHROME,
    join(homedir(), '.cache/ms-playwright/chromium-1148/chrome-linux/chrome'),
    '/opt/meta-chromium/chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome',
  ].filter(Boolean);
  for (const path of candidates) {
    try {
      await access(path);
      return path;
    } catch {
      // try the next one
    }
  }
  throw new Error('No Chromium found; set CHROME=/path/to/chrome');
}

function serveGame() {
  const server = createServer(async (request, response) => {
    const path = normalize(decodeURIComponent(new URL(request.url, 'http://x').pathname)).replace(/^([/\\])+/, '');
    if (path === 'favicon.ico') { // the game ships no icon; answer quietly so the page log stays clean
      response.writeHead(204);
      response.end();
      return;
    }
    try {
      const body = await readFile(join(GAME, path || 'index.html'));
      response.writeHead(200, { 'content-type': TYPES[extname(path || '.html')] ?? 'application/octet-stream' });
      response.end(body);
    } catch {
      response.writeHead(404);
      response.end('not found');
    }
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function openBrowser(chrome, profile) {
  const child = spawn(chrome, [
    '--headless=new', '--no-sandbox', '--disable-gpu', '--hide-scrollbars', '--mute-audio', '--remote-debugging-port=0',
    `--user-data-dir=${profile}`, `--window-size=${WIDTH},${HEIGHT}`, 'about:blank',
  ], { stdio: ['ignore', 'ignore', 'pipe'] });
  const port = await new Promise((resolve, reject) => {
    let seen = '';
    child.stderr.on('data', (chunk) => {
      seen += chunk;
      const found = seen.match(/DevTools listening on ws:\/\/127\.0\.0\.1:(\d+)\//);
      if (found) resolve(Number(found[1]));
    });
    child.on('exit', () => reject(new Error(`Chromium exited early: ${seen.slice(-400)}`)));
    setTimeout(() => reject(new Error('Chromium did not start in 20 s')), 20000);
  });
  const pages = await (await fetch(`http://127.0.0.1:${port}/json`)).json();
  const socket = new WebSocket(pages.find((page) => page.type === 'page').webSocketDebuggerUrl);
  await new Promise((resolve) => socket.addEventListener('open', resolve, { once: true }));
  let nextId = 1;
  const waiting = new Map();
  const problems = [];
  socket.addEventListener('message', (event) => {
    const message = JSON.parse(event.data);
    if (message.id && waiting.has(message.id)) {
      waiting.get(message.id)(message);
      waiting.delete(message.id);
    } else if (message.method === 'Runtime.exceptionThrown') {
      const d = message.params.exceptionDetails;
      problems.push(`${d.exception?.description ?? d.text} @ ${d.url ?? ''}:${d.lineNumber}`);
    } else if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error') {
      problems.push(`${message.params.entry.text} ${message.params.entry.url ?? ''}`);
    }
  });
  const send = (method, params = {}) => new Promise((resolve) => {
    const id = nextId++;
    waiting.set(id, resolve);
    socket.send(JSON.stringify({ id, method, params }));
  });
  await send('Page.enable');
  await send('Runtime.enable');
  await send('Log.enable');
  await send('Emulation.setDeviceMetricsOverride', { width: WIDTH, height: HEIGHT, deviceScaleFactor: 1, mobile: false });
  return { child, send, problems, close: () => { socket.close(); child.kill(); } };
}

async function capture(browser, url, file, quality) {
  browser.problems.length = 0;
  await browser.send('Page.navigate', { url });
  let ready = false;
  for (let tries = 0; tries < 300 && !ready; tries++) {
    await sleep(200);
    const state = await browser.send('Runtime.evaluate', { expression: 'document.documentElement.dataset.shot || ""' });
    ready = state.result?.result?.value === 'ready';
    if (browser.problems.length) break;
  }
  if (!ready) throw new Error(`Scene never became ready: ${url}\n${browser.problems.join('\n')}`);
  await sleep(150);
  const shot = await browser.send('Page.captureScreenshot', { format: 'jpeg', quality });
  const bytes = Buffer.from(shot.result.data, 'base64');
  await writeFile(file, bytes);
  return bytes.length;
}

const [onlyScene, overrides, outFile] = process.argv.slice(2);
const server = await serveGame();
const profile = await mkdtemp(join(tmpdir(), 'tidewater-shots-'));
const browser = await openBrowser(await findChrome(), profile);
try {
  const base = `http://127.0.0.1:${server.address().port}/index.html`;
  for (const [scene, name] of SHOTS) {
    if (onlyScene && onlyScene !== scene && onlyScene !== 'all') continue;
    const file = outFile ?? join(ROOT, 'screenshots', name);
    let quality = 90;
    let size = await capture(browser, `${base}?shot=${scene}${overrides ? `&${overrides}` : ''}`, file, quality);
    while (size > 250 * 1024 && quality > 50) {
      quality -= 6; // every screenshot has to stay under 256 KiB
      size = await capture(browser, `${base}?shot=${scene}${overrides ? `&${overrides}` : ''}`, file, quality);
    }
    console.log(`${scene}: ${file} ${size} bytes, quality ${quality}${browser.problems.length ? `, page errors: ${browser.problems.join(' | ')}` : ''}`);
  }
} finally {
  browser.close();
  server.close();
  await rm(profile, { recursive: true, force: true }).catch(() => {});
}
