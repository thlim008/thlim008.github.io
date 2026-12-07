// 사이트를 PDF로 저장한다 (Chrome 필요).
// 사용법: 로컬 서버를 켠 뒤   node tools/make-pdf.mjs http://127.0.0.1:5173/ assets/portfolio.pdf
import { spawn } from 'node:child_process';
import { writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { connect as tcp } from 'node:net';
import { randomBytes } from 'node:crypto';

const base = process.argv[2] || 'http://127.0.0.1:5173/';
const out = process.argv[3] || 'assets/portfolio.pdf';
const chrome = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const port = 9333;
const W = 1440, H = 900; // 페이지 한 장 = 화면 한 장

const proc = spawn(chrome, ['--headless=new', '--disable-gpu', '--hide-scrollbars',
  `--remote-debugging-port=${port}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), 'pdf-'))}`, 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

try {
  let targets;
  for (let i = 0; i < 50 && !targets; i++) {
    try { targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); } catch { await sleep(200); }
  }
  const ws = await connect(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
  let seq = 0; const waits = new Map(); const events = [];
  ws.onmessage = (text) => {
    const m = JSON.parse(text);
    if (m.id && waits.has(m.id)) { const { ok, no } = waits.get(m.id); waits.delete(m.id); m.error ? no(new Error(m.error.message)) : ok(m.result); }
    else if (m.method) events.push(m.method);
  };
  const send = (method, params = {}) => new Promise((ok, no) => { const id = ++seq; waits.set(id, { ok, no }); ws.send(JSON.stringify({ id, method, params })); });

  await send('Page.enable');
  await send('Emulation.setEmulatedMedia', { media: 'screen' });
  await send('Emulation.setDeviceMetricsOverride', { width: W, height: H, deviceScaleFactor: 1, mobile: false });
  const url = base + (base.includes('?') ? '&' : '?') + 'pdf=1&t=' + Date.now();
  await send('Page.navigate', { url });
  for (let i = 0; i < 100 && !events.includes('Page.loadEventFired'); i++) await sleep(100);
  await send('Runtime.evaluate', { awaitPromise: true, expression:
    `Promise.all([document.fonts.ready].concat(Array.from(document.images).map(function (im) { return im.decode().catch(function () {}); }))).then(function () { return new Promise(function (r) { setTimeout(r, 800); }); })` });
  const { data } = await send('Page.printToPDF', { printBackground: true, preferCSSPageSize: false,
    paperWidth: W / 96, paperHeight: H / 96, marginTop: 0, marginBottom: 0, marginLeft: 0, marginRight: 0 });
  writeFileSync(out, Buffer.from(data, 'base64'));
  console.log('saved', out, Math.round(data.length * 0.75 / 1024) + ' KB');
  ws.close();
} finally {
  proc.kill();
}

// Node 18에는 WebSocket이 없어서, Chrome과 대화하는 데 필요한 만큼만 직접 구현
function connect(wsUrl) {
  const u = new URL(wsUrl);
  return new Promise((resolve, reject) => {
    const sock = tcp(Number(u.port), u.hostname);
    let buf = Buffer.alloc(0), open = false, parts = [];
    const api = {
      onmessage() {},
      send(text) {
        const body = Buffer.from(text), mask = randomBytes(4);
        let head;
        if (body.length < 126) head = Buffer.from([0x81, 0x80 | body.length]);
        else if (body.length < 65536) { head = Buffer.alloc(4); head[0] = 0x81; head[1] = 0x80 | 126; head.writeUInt16BE(body.length, 2); }
        else { head = Buffer.alloc(10); head[0] = 0x81; head[1] = 0x80 | 127; head.writeBigUInt64BE(BigInt(body.length), 2); }
        const masked = Buffer.alloc(body.length);
        for (let i = 0; i < body.length; i++) masked[i] = body[i] ^ mask[i & 3];
        sock.write(Buffer.concat([head, mask, masked]));
      },
      close() { sock.destroy(); },
    };
    const CRLF = String.fromCharCode(13, 10);
    sock.on('connect', () => sock.write([
      `GET ${u.pathname} HTTP/1.1`, `Host: ${u.host}`, 'Upgrade: websocket', 'Connection: Upgrade',
      `Sec-WebSocket-Key: ${randomBytes(16).toString('base64')}`, 'Sec-WebSocket-Version: 13', '', '',
    ].join(CRLF)));
    sock.on('error', reject);
    sock.on('data', (chunk) => {
      buf = Buffer.concat([buf, chunk]);
      if (!open) {
        const end = buf.indexOf(CRLF + CRLF);
        if (end < 0) return;
        if (!/^HTTP\/1\.1 101/.test(buf.toString('latin1', 0, end))) return reject(new Error('websocket handshake failed'));
        buf = buf.subarray(end + 4); open = true; resolve(api);
      }
      for (;;) {
        if (buf.length < 2) return;
        const fin = buf[0] & 0x80, op = buf[0] & 0x0f;
        let len = buf[1] & 0x7f, off = 2;
        if (len === 126) { if (buf.length < 4) return; len = buf.readUInt16BE(2); off = 4; }
        else if (len === 127) { if (buf.length < 10) return; len = Number(buf.readBigUInt64BE(2)); off = 10; }
        if (buf.length < off + len) return;
        const payload = buf.subarray(off, off + len);
        buf = buf.subarray(off + len);
        if (op === 0x8) return sock.destroy();
        if (op === 0x9 || op === 0xA) continue;
        parts.push(payload);
        if (fin) { const text = Buffer.concat(parts).toString('utf8'); parts = []; api.onmessage(text); }
      }
    });
  });
}
