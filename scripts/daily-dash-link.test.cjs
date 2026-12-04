// LINE 通知裡的儀表板連結（js/pages/daily.js DASH-LINK-PURE-BEGIN/END）純函式測試：node scripts/daily-dash-link.test.cjs
//   2026-12 網址從 kelly83117.github.io 搬到 playbox-tw.github.io。不碰瀏覽器、不碰雲端。
'use strict';
const fs = require('fs'), path = require('path'), assert = require('assert');
const ROOT = path.resolve(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8').replace(/\r\n/g, '\n');
const src = read('js/pages/daily.js');
const A = '/* ═══ DASH-LINK-PURE-BEGIN ═══ */', B = '/* ═══ DASH-LINK-PURE-END ═══ */';
const i = src.indexOf(A), j = src.indexOf(B);
if (i < 0 || j < 0 || src.indexOf(A, i + 1) >= 0) throw new Error('找不到或重複 DASH-LINK-PURE 標記');
const { _dashLinkPure: f } = new Function(src.slice(i, j) + '\nreturn { _dashLinkPure };')();
let n = 0; const eq = (a, b, m) => { assert.strictEqual(a, b, m + '：得到 ' + a); n++; };

const NEW = 'https://playbox-tw.github.io/ec-dashboard/';
const L = (href) => { const u = new URL(href); return { hostname: u.hostname, origin: u.origin, pathname: u.pathname, search: u.search, hash: u.hash }; };

// ── 正式站：目前所在的儀表板根目錄，不帶 hash／query ──
eq(f(L('https://kelly83117.github.io/ec-dashboard/'), NEW), 'https://kelly83117.github.io/ec-dashboard/', '舊網址根目錄');
eq(f(L('https://kelly83117.github.io/ec-dashboard/#office-d1'), NEW), 'https://kelly83117.github.io/ec-dashboard/', '舊網址帶 hash');
eq(f(L('https://kelly83117.github.io/ec-dashboard/?lsmig=old#x'), NEW), 'https://kelly83117.github.io/ec-dashboard/', '舊網址帶 query＋hash');
eq(f(L('https://kelly83117.github.io/ec-dashboard/index.html'), NEW), 'https://kelly83117.github.io/ec-dashboard/', '舊網址 index.html');
eq(f(L('https://kelly83117.github.io/ec-dashboard'), NEW), 'https://kelly83117.github.io/ec-dashboard/', '舊網址沒有結尾斜線');
eq(f(L('https://playbox-tw.github.io/ec-dashboard/'), NEW), 'https://playbox-tw.github.io/ec-dashboard/', '新網址根目錄');
eq(f(L('https://playbox-tw.github.io/ec-dashboard/index.html?v=1#health'), NEW), 'https://playbox-tw.github.io/ec-dashboard/', '新網址 index.html＋query＋hash');
eq(f(L('https://PLAYBOX-TW.github.io/ec-dashboard/'), NEW), 'https://playbox-tw.github.io/ec-dashboard/', '網域大小寫（URL 本身會轉小寫）');

// ── localhost（離線測試站／本機測試站）：新網址 ──
eq(f(L('http://localhost:8001/'), NEW), NEW, 'localhost:8001');
eq(f(L('http://localhost:8001/#office-d1'), NEW), NEW, 'localhost 帶 hash');
eq(f(L('http://127.0.0.1:8000/index.html'), NEW), NEW, '127.0.0.1');
eq(f(L('http://[::1]:8001/'), NEW), NEW, '::1');
eq(f({ hostname: 'LOCALHOST', origin: 'http://LOCALHOST:8001', pathname: '/' }, NEW), NEW, 'hostname 大寫');

// ── 新網址讀不到（lsmigrate.js 沒掛上 window）：localhost 退回目前網址，不會變空字串 ──
eq(f(L('http://localhost:8001/#x'), ''), 'http://localhost:8001/', 'localhost 沒有新網址 ⇒ 目前網址');
eq(f(L('http://localhost:8001/'), undefined), 'http://localhost:8001/', 'newUrl undefined');

// ── 其他網域（例如之後換自訂網域）一樣取目前網址 ──
eq(f(L('https://dash.example.com/'), NEW), 'https://dash.example.com/', '其他網域根目錄');
eq(f(L('https://dash.example.com/a/b/'), NEW), 'https://dash.example.com/a/b/', '其他網域子目錄');

// ── 接線：三處都用同一支、daily.js 不再有舊網址；lsmigrate.js 掛出 LSMIG_NEW_URL ──
eq((src.match(/'\\n→ 前往儀表板查看 ' \+ _dashboardLinkUrl\(\)/g) || []).length, 3, '三處 LINE 通知都改用 _dashboardLinkUrl()');
eq((src.match(/kelly83117/g) || []).length, 1, 'daily.js 只剩註解裡的 1 次 kelly83117');
eq(/https:\/\/kelly83117\.github\.io\/ec-dashboard\//.test(src), false, 'daily.js 沒有寫死的舊網址');
const ls = read('js/pages/lsmigrate.js');
eq(/^Object\.assign\(window, \{ LSMIG_NEW_URL \}\);/m.test(ls), true, 'lsmigrate.js 掛出 LSMIG_NEW_URL');
eq(ls.indexOf("const LSMIG_NEW_URL = '" + NEW + "';") >= 0, true, 'LSMIG_NEW_URL 是新網址');

console.log('daily-dash-link：' + n + ' 項全過');
