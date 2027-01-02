'use strict';

// Draws made-up screenshots and gives them to the real app in a real browser (headless Chromium, no extra package):
// what the text reader makes of them, and what the page does with it.
// PB_CHROME = the browser to use; PB_HTML = another index.html. No browser found: chrome() is null and the tests are skipped.

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const { spawn, spawnSync } = require('node:child_process');

const ROOT = path.join(__dirname, '..', '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png', '.jpg': 'image/jpeg', '.gz': 'application/octet-stream' };

function chrome() {
  if (process.env.PB_CHROME) return process.env.PB_CHROME;
  const store = process.env.PLAYWRIGHT_BROWSERS_PATH || path.join(os.homedir(), '.cache', 'ms-playwright');
  const found = [];
  for (const d of fs.existsSync(store) ? fs.readdirSync(store).sort().reverse() : []) {
    for (const f of ['chrome-headless-shell-linux64/chrome-headless-shell', 'chrome-linux64/chrome', 'chrome-linux/chrome']) {
      if (fs.existsSync(path.join(store, d, f))) found.push(path.join(store, d, f));
    }
  }
  if (found.length) return found[0];
  return ['chromium', 'chromium-browser', 'google-chrome'].find((c) => spawnSync(c, ['--version']).status === 0) || null;
}

// Runs in the browser, next to the app in a frame. cases: see the tests
async function inBrowser(cases) {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const until = async (f, ms) => { for (const end = Date.now() + ms; Date.now() < end; await wait(40)) { const v = f(); if (v) return v; } return null; };

  // the crew app's duty screen: a coloured header per flight (white text, a round icon left, a logo right), its lines below
  function duty(c) {
    const look = Object.assign({ w: 1080, header: '#12305f', headText: '#fff', page: '#fff', box: '#f0f2f2', text: '#111', font: 'DejaVu Sans', icon: true, logo: true, cropTop: 0, cropBottom: 0 }, c);
    const k = look.w / 1080, rows = (f) => f.lines.length, above = look.trip ? 270 + look.trip.length * 38 + 30 : 0;
    const high = look.flights.reduce((h, f) => h + 130 + rows(f) * 47, 30) + above + (look.bar ? 90 : 0);      // trip: the lines of its head; bar: the dark line at the very bottom
    const cv = document.createElement('canvas');
    const cutTop = Math.round(look.cropTop * k);
    cv.width = look.w; cv.height = Math.round((high - look.cropBottom) * k) - cutTop;
    const g = cv.getContext('2d');
    g.fillStyle = look.page; g.fillRect(0, 0, cv.width, cv.height);
    g.translate(0, -cutTop); g.scale(k, k);
    let y = 16 + above;
    if (look.trip) {
      g.fillStyle = look.header; g.fillRect(0, 0, 1080, 266);
      g.fillStyle = '#fff'; g.font = '25px "' + look.font + '"'; g.fillText('DECEMBER', 480, 145); g.fillText('7:15', 35, 60);
      for (let i = 0; i < 7; i++) { g.fillStyle = '#3fb8d8'; g.fillRect(86 + i * 144, 182, 57, 57); g.fillStyle = '#fff'; g.font = 'bold 19px "' + look.font + '"'; g.fillText(String(8 + i), 103 + i * 144, 232); }
      g.fillStyle = look.box; g.fillRect(0, 272, 1080, look.trip.length * 38 + 20);
      g.fillStyle = look.text; g.font = 'bold 25px "' + look.font + '"';
      look.trip.forEach((l, i) => { g.fillText(l[0], 23, 312 + i * 38); if (l[1]) g.fillText(l[1], 487, 312 + i * 38); });
    }
    if (look.bar) { g.fillStyle = look.header; g.fillRect(0, high - 80, 1080, 80); g.fillStyle = '#fff'; g.font = '25px "' + look.font + '"'; g.fillText(look.bar, 40, high - 32); }
    look.flights.forEach((f) => {
      g.fillStyle = f.header || look.header; g.fillRect(66, y, look.right || 992, 91);
      if (look.icon) {
        g.beginPath(); g.arc(66, y + 46, 44, 0, 7); g.fill();
        g.beginPath(); g.arc(66, y + 46, 40, 0, 7); g.fillStyle = '#fff'; g.fill();
        g.save(); g.translate(66, y + 46); g.rotate(0.8); g.fillStyle = f.header || look.header;
        g.fillRect(-5, -28, 10, 56); g.beginPath(); g.moveTo(0, -12); g.lineTo(28, 10); g.lineTo(-28, 10); g.fill(); g.restore();
      }
      if (look.logo) {
        g.fillStyle = '#d94f3d'; g.beginPath(); g.moveTo(968, y + 4); g.lineTo(1036, y); g.lineTo(1006, y + 68); g.fill();
        g.fillStyle = '#9c2338'; g.beginPath(); g.moveTo(1036, y); g.lineTo(1006, y + 30); g.lineTo(1006, y + 68); g.fill();
      }
      g.fillStyle = f.headText || look.headText; g.font = '44px "' + look.font + '"'; g.fillText(f.head, 138, y + 63);
      const top = y + 97;
      g.fillStyle = look.box; g.fillRect(73, top, 985, rows(f) * 47 + 20);
      g.fillStyle = look.text; g.font = '25px "' + look.font + '"';
      f.lines.forEach((l, i) => { g.fillText(l[0], 89, top + 39 + i * 47); if (l[1]) g.fillText(l[1], 578, top + 39 + i * 47); });
      g.strokeStyle = '#5aaed0'; g.lineWidth = 3; g.beginPath(); g.moveTo(1026, top + 106); g.lineTo(1042, top + 122); g.lineTo(1026, top + 138); g.stroke();
      y = top + rows(f) * 47 + 33;
    });
    return cv;
  }
  // plain lines on a page; bands = rows with a colour of their own
  function plain(c) {
    const size = c.size || 26, step = Math.round(size * 1.8), cv = document.createElement('canvas');
    cv.width = c.w || 1080; cv.height = step * c.rows.length + 40;
    const g = cv.getContext('2d');
    g.fillStyle = c.page || '#fff'; g.fillRect(0, 0, cv.width, cv.height);
    g.font = size + 'px "' + (c.font || 'DejaVu Sans') + '"';
    c.rows.forEach((r, i) => {
      if (r.band) { g.fillStyle = r.band; g.fillRect(0, 20 + i * step, cv.width, step); }
      g.fillStyle = r.text || c.text || '#111';
      r.cells.forEach((t, j) => g.fillText(t, c.cols ? c.cols[j] : 30, 20 + i * step + Math.round(step * 0.68)));
    });
    return cv;
  }

  const frame = document.createElement('iframe');
  frame.style.cssText = 'width:420px;height:900px;border:0';
  const out = [];
  for (const c of cases) {
    await new Promise((r) => { frame.onload = r; frame.src = '/index.html'; document.body.appendChild(frame); });
    const win = frame.contentWindow, doc = frame.contentDocument;
    const open = { rotation: 'rotation', coverage: 'res_coverage' }[c.where] || 'far117';
    await until(() => win.PB && win.PB.modules && win.PB.modules.mount && doc.getElementById('pb-module-root'), 10000);
    await wait(300);
    const s = doc.createElement('script'); s.src = './vendor/tesseract/tesseract.min.js';
    await new Promise((r) => { s.onload = r; doc.head.appendChild(s); });
    const real = win.Tesseract.recognize, looks = [];
    win.Tesseract.recognize = async function(img) { const t = performance.now(), r = await real.apply(this, arguments); looks.push({ text: r.data.text, ms: Math.round(performance.now() - t) }); return r; };
    win.PB.modules.mount(open, doc.getElementById('pb-module-root'));
    const input = await until(() => doc.querySelector({ rotation: '#rot-flown-file', coverage: '#rc-file-input' }[c.where] || '#f117-ocr-file'), 5000);
    const r = { name: c.name, looks };
    if (!input) { r.error = 'no file box'; out.push(r); continue; }
    let blob;
    if (c.url) blob = await (await fetch(c.url)).blob();
    else {
      const cv = (c.rows ? plain : duty)(c);
      r.size = cv.width + 'x' + cv.height;
      blob = await new Promise((ok) => cv.toBlob(ok, c.type || 'image/png', 0.9));
    }
    const dt = new win.DataTransfer();
    dt.items.add(new win.File([blob], 'shot', { type: blob.type }));
    input.files = dt.files;
    const t0 = performance.now();
    input.dispatchEvent(new win.Event('change', { bubbles: true }));
    if (open === 'far117') {
      await until(() => doc.querySelector('#f117-read-card') || /error|failed/i.test((doc.querySelector('#f117-ocr-status') || {}).textContent), 60000);
      r.text = win._f117LastOcrText;
      r.state = win.PB.storage.get('far117.state', null);
      r.card = (doc.querySelector('#f117-read-card') || {}).textContent;
      r.results = (doc.querySelector('#f117-results') || {}).textContent;
      r.duties = [...doc.querySelectorAll('.f117-duty')].map((b) => b.textContent);
      r.picked = [];
      for (let k = 0; k < r.duties.length; k++) {      // a tap on each duty
        doc.querySelector('#f117-duty-' + k).click();
        r.picked.push({ state: win.PB.storage.get('far117.state', null), results: doc.querySelector('#f117-results').textContent });
      }
      r.shown = doc.body.textContent + [...doc.querySelectorAll('textarea')].map((t) => t.value).join(' ');
    } else {
      await until(() => looks.length, 60000);
      await wait(300);
      r.text = looks[0] && looks[0].text;
      r.shown = doc.body.textContent;
    }
    r.ms = Math.round(performance.now() - t0);
    out.push(r);
  }
  await fetch('/__done', { method: 'POST', body: JSON.stringify(out) });
}

// Gives each case to the app, one after the other. files: { '/name.png': absolute path } for cases with a url
function readAll(cases, files) {
  return new Promise((resolve, reject) => {
    let browser, dir, timer;
    const server = http.createServer((q, a) => {
      const url = q.url.split('?')[0];
      if (url === '/__done') {
        let body = '';
        q.on('data', (d) => { body += d; }).on('end', () => { a.end(); stop(); resolve(JSON.parse(body)); });
        return;
      }
      if (url === '/__read') { a.writeHead(200, { 'content-type': 'text/html' }); a.end('<meta charset="utf-8"><body><script>(' + inBrowser + ')(' + JSON.stringify(cases) + ').catch(function(e) { fetch("/__done", { method: "POST", body: JSON.stringify([{ error: String(e && e.stack) }]) }); })</script>'); return; }
      const file = url === '/index.html' && process.env.PB_HTML || files && files[url] || path.join(ROOT, path.normalize(url));
      if (url === '/sw.js' || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { a.writeHead(404); a.end(); return; }
      a.writeHead(200, { 'content-type': TYPES[path.extname(file)] || 'application/octet-stream' });
      fs.createReadStream(file).pipe(a);
    });
    const stop = () => { clearTimeout(timer); if (browser) browser.kill('SIGKILL'); server.closeAllConnections(); server.close(); if (dir) setTimeout(() => fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5 }), 300); };
    server.listen(0, '127.0.0.1', () => {
      dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pb-reading-'));
      browser = spawn(chrome(), ['--headless', '--no-sandbox', '--disable-gpu', '--no-first-run', '--user-data-dir=' + dir, 'http://127.0.0.1:' + server.address().port + '/__read'], { stdio: 'ignore' });
      browser.on('error', (e) => { stop(); reject(e); });
      timer = setTimeout(() => { stop(); reject(new Error('the browser took too long')); }, 30000 + cases.length * 40000);
    });
  });
}

// Made-up duties: n flights in a row, with the lines the crew app prints
const CITIES = ['ATL', 'MCO', 'LGA', 'BOS', 'MIA', 'DTW', 'MSP', 'SEA'];
function flights(n, from) {
  const two = (x) => String(x).padStart(2, '0'), hm = (m) => two(Math.floor(m / 60)) + two(m % 60);
  const out = [];
  for (let i = 0, t = 400; i < n; i++, t += 130) {
    const a = CITIES[((from || 0) + i) % 8], b = CITIES[((from || 0) + i + 1) % 8];
    out.push({
      head: 'DL' + (9001 + i * 113) + ' : ' + a + '-' + b, dep: a, arr: b, depAt: hm(t), arrAt: hm(t + 85),
      lines: (i ? [] : [['Rpt- ' + hm(t - 60) + ' 24DEC', 'Apr Rpt-']]).concat([['Dep- ' + hm(t) + ' 24DEC', 'Gate- H' + (11 + i)], ['Arr- ' + hm(t + 85) + ' 24DEC', 'Gate- A' + (7 + i)],
        ['Blk- 1:25/Turn- 0:45', 'Eqp/Ship- 738/377' + i], ['M/U- 00:1' + i, '']]),
    });
  }
  return out;
}

// A trip of several days as the crew app shows it: its head, each day's flights, a layover after each. legs: flights per day
function days(legs) {
  const two = (x) => String(x).padStart(2, '0'), hm = (m) => two(Math.floor(m / 60)) + two(m % 60);
  const cards = [], duties = [];
  let n = 0;
  legs.forEach((count, d) => {
    const date = 10 + d + 'DEC', own = [], start = 365 + d * 35;
    for (let i = 0, t = start + 60; i < count; i++, t += 140, n++) {
      const a = CITIES[n % 8], b = CITIES[(n + 1) % 8], last = i === count - 1;
      const turn = !last ? '0:55' : d < legs.length - 1 ? Math.floor((1440 + 35 - 140 * (count - 1) - 85) / 60) + ':' + two((1440 + 35 - 140 * (count - 1) - 85) % 60) : '15:40';
      cards.push({ head: 'DL' + (9001 + n * 113) + ' : ' + a + '-' + b, lines: (i || !d ? [] : [['Rpt- ' + hm(start) + ' ' + date, 'Apr Rpt-']]).concat([['Dep- ' + hm(t) + ' ' + date, 'Gate- H' + (11 + i)],
        ['Arr- ' + hm(t + 85) + ' ' + date, 'Gate- A' + (7 + i)], ['Blk- 1:25/Turn- ' + turn, 'Eqp/Ship- 738/377' + i], ['M/U- 00:1' + i, '']]) });
      own.push([a, b, hm(t), hm(t + 85), 85].join(' '));
    }
    cards.push({ head: 'LAYOVER: ' + CITIES[n % 8], header: '#0a55a8', lines: [['HOTEL SOMEWHERE BAYSIDE', '555-010-2600'], ['SHUTTLE ONE', '555-010-2727'], ['LIMO', 'Rest- 14:0' + d]] });
    duties.push({ report: hm(start), date: '2026-12-' + (10 + d), legs: own });
  });
  return { duties, flights: cards, trip: [['10Dec NYC 9500', 'Apr Rpt-'], [legs.length + ' Days', 'Credit- 14:20'], ['Rpt- ' + duties[0].report + ' 10DEC', 'TAFB- 49:30'], ['Rls- 1015 ' + (9 + legs.length) + 'DEC', 'M/U- 00:12'], ['Layover- MCO, BOS', '']] };
}

module.exports = { chrome, readAll, flights, days };
