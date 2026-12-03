#!/usr/bin/env node
// 酷澎買斷 塊 1：帳單明細解析純函式＋雲端物件的 node 測試（只讀，不寫任何檔案、不連網路、不碰 Firestore）。
//
//   node scripts/coupang-buyout.test.cjs
//
// 從 js/profit.js 抽 CUP-BUYOUT-PURE-BEGIN/END 區塊，用 new Function 跑；從 js/firebase.js 抽讀回比對 cupBuyoutSame。
// 樣本＝11 月帳單 119609 下載明細（template_119609.xlsx）的 10 列，逐字抄進來（只有帳單／PO／SKU／品名／單價／件數，沒有個資），不讀真檔。
'use strict';
const fs = require('fs'), path = require('path');

const ROOT = path.resolve(__dirname, '..');
let pass = 0, fail = 0;
const ok = (cond, name, extra) => { if (cond) pass++; else { fail++; console.error('✗ ' + name + (extra ? '\n    ' + extra : '')); } };
const eq = (a, b, name) => { const A = String(JSON.stringify(a)), B = String(JSON.stringify(b)); ok(A === B, name, A !== B ? '得到 ' + A.slice(0, 400) + '\n    預期 ' + B.slice(0, 400) : ''); };

const src = fs.readFileSync(path.join(ROOT, 'js/profit.js'), 'utf8').replace(/\r\n/g, '\n');
const fb = fs.readFileSync(path.join(ROOT, 'js/firebase.js'), 'utf8').replace(/\r\n/g, '\n');
function between(s, a, b) {
  const i = s.indexOf(a), j = s.indexOf(b, i);
  if (i < 0 || j < 0) throw new Error('找不到標記 ' + a + ' / ' + b);
  if (s.indexOf(a, i + 1) >= 0) throw new Error('標記重複：' + a);
  return s.slice(i, j + b.length);
}
const block = between(src, 'CUP-BUYOUT-PURE-BEGIN', 'CUP-BUYOUT-PURE-END');
const P = new Function('/*' + block + '*/\nreturn { CUP_BUYOUT_HEADERS, CUP_BUYOUT_VAT, CUP_BUYOUT_MAP_SEED, cupBuyoutNum, cupBuyoutParseBill };')();
const { cupBuyoutParseBill: parse, cupBuyoutNum: num } = P;

// 純函式區塊不可以碰 DOM／Store／localStorage／雲端
ok(!/document\.|window\.|Store\.|localStorage|__cloud/.test(block.slice(block.indexOf('*/') + 2).replace(/\/\/[^\n]*/g, '')), '純函式區塊不碰 DOM／Store／localStorage／雲端');

const HDR = ['Grouping No.', 'PO No.', 'Sku No.', 'Sku Name', 'Unit Price(With VAT)', 'Inbound Qty', 'Adjust Qty', 'Total Qty'];
const SAMPLE = [
  HDR,
  ['119609', '13000000619052', '522244896536168', '兩用收納頸枕 後高款 附織帶, 藏青色, 138 x 22cm, 1套', '134', '20', '0', '20'],
  ['119609', '13000000619052', '522244896536170', '兩用收納頸枕 後高款, 粉色, 138 x 22cm, 1個', '134', '20', '0', '20'],
  ['119609', '13000000626754', '522244896538351', '三頭鑰匙扣燈, 黑色, 1個', '104', '1', '0', '1'],
  ['119609', '13000000626754', '522244896538351', '三頭鑰匙扣燈, 黑色, 1個', '104', '9', '0', '9'],
  ['119609', '13000000628854', '522244896538351', '三頭鑰匙扣燈, 黑色, 1個', '104', '5', '0', '5'],
  ['119609', '13000000630161', '522244896536552', '升級雙曆靜音掛鐘, 曜石黑, 1個', '299', '3', '0', '3'],
  ['119609', '13000000647428', '522244896538361', '雙層衣物壓縮收納袋, 橘黃色, 40 x 28 x 15cm, 1個', '74', '20', '0', '20'],
  ['119609', '13000000700605', '522244896536552', '升級雙曆靜音掛鐘, 曜石黑, 1個', '299', '5', '0', '5'],
  ['119609', '13000000700605', '522244896536552', '升級雙曆靜音掛鐘, 曜石黑, 1個', '299', '4', '0', '4'],
  ['119609', '13000000702531', '522244896536552', '升級雙曆靜音掛鐘, 曜石黑, 1個', '299', '4', '0', '4'],
];
const clone = a => a.map(r => r.slice());

// ── 1. 樣本：11 月帳單 119609 ──
{
  const r = parse(SAMPLE);
  ok(r.ok, '樣本 ok', JSON.stringify(r.problems));
  eq(r.problems, [], '樣本沒有 problems');
  eq(r.warnings, [], '樣本沒有 warnings');
  eq(r.headerRow, 1, '標題列＝第 1 列');
  eq(r.billNo, '119609', '帳單號碼');
  eq(r.qty, 91, '件數 91');
  eq(r.taxed, 13184, '含稅 13,184');
  eq(r.untaxed, 12556, '未稅 12,556');
  eq(r.tax, 628, '稅 628');
  eq(r.skuCount, 5, '5 個 SKU');
  eq(r.poCount, 7, '7 張 PO');
  eq(r.rows.length, 10, '10 列都收');
  eq(r.pos, ['13000000619052', '13000000626754', '13000000628854', '13000000630161', '13000000647428', '13000000700605', '13000000702531'], 'PO 清單排序');
  eq(r.skus, ['522244896536168', '522244896536170', '522244896536552', '522244896538351', '522244896538361'], 'SKU 清單排序');
  const s = r.bySku;
  eq([s['522244896536168'].qty, s['522244896536170'].qty, s['522244896538351'].qty, s['522244896536552'].qty, s['522244896538361'].qty], [20, 20, 15, 16, 20], '逐 SKU 件數');
  eq(s['522244896536552'].pos, ['13000000630161', '13000000700605', '13000000702531'], '掛鐘跨 3 張 PO');
  eq(s['522244896536552'].rows, 4, '掛鐘 4 列合併');
  eq(s['522244896536552'].taxed, 4784, '掛鐘含稅 299×16');
  eq(s['522244896538351'].pos, ['13000000626754', '13000000628854'], '鑰匙扣燈 2 張 PO（同 PO 兩列）');
  eq(s['522244896538351'].units, [104], '單價一種');
  eq(s['522244896538351'].name, '三頭鑰匙扣燈, 黑色, 1個', '品名');
  eq(Object.values(s).reduce((t, x) => t + x.taxed, 0), 13184, 'SKU 含稅加總＝帳單含稅');
  eq(r.rows[0], { row: 2, billNo: '119609', po: '13000000619052', sku: '522244896536168', name: '兩用收納頸枕 後高款 附織帶, 藏青色, 138 x 22cm, 1套', unit: 134, inQty: 20, adjQty: 0, qty: 20 }, '逐列形狀');
  // 未稅是整張合計後再除；逐列先除四捨五入再加會是另一個數（這份剛好也會差）
  const perRow = r.rows.reduce((t, x) => t + Math.round(x.unit * x.qty / 1.05), 0);
  ok(r.untaxed === Math.round(13184 / 1.05), '未稅＝合計 ÷1.05 四捨五入（逐列先除＝' + perRow + '）');
}

// ── 2. 文字轉數字 ──
eq([num('1,234'), num(' 134 '), num('1 234'), num('1　234'), num('NT$134'), num('$1,299.50'), num('-3'), num('\t20 '), num('1，234'), num(7)],
  [1234, 134, 1234, 1234, 134, 1299.5, -3, 20, 1234, 7], '逗號／空白／全形空白／NBSP／NT$ 都轉得對');
eq([num(''), num('   '), num(null), num(undefined)], [null, null, null, null], '空白回 null');
ok([num('12a'), num('--'), num('1.2.3'), num('$'), num('—'), num(Infinity)].every(v => Number.isNaN(v)), '不是數字回 NaN');
{
  const rows = clone(SAMPLE);
  rows[1][4] = ' 1,34 ';   // 逗號＋空白的單價（=134）
  rows[2][5] = '2 0'; rows[2][7] = ' 20 ';
  const r = parse(rows);
  ok(r.ok && r.taxed === 13184 && r.qty === 91, '數字有逗號或空白照樣算對', JSON.stringify(r.problems));
}
{
  const rows = clone(SAMPLE);
  rows[3][7] = '12a';
  const r = parse(rows);
  ok(!r.ok, '非數字 ⇒ ok:false');
  eq(r.problems.map(p => [p.row, p.col, p.code]), [[4, 'Total Qty', 'nan']], '非數字的 problem 帶列號與欄名');
  eq(r.qty, 90, '有問題的列不算進合計');
}

// ── 3. 欄位缺漏 ──
{
  const rows = SAMPLE.map(r => r.filter((_, j) => j !== 6));   // 拿掉 Adjust Qty
  const r = parse(rows);
  ok(!r.ok, '缺欄 ⇒ ok:false');
  eq(r.problems.map(p => p.code), ['header'], '缺欄 ⇒ header');
  ok(/Adjust Qty/.test(r.problems[0].msg), '訊息寫出缺哪一欄', r.problems[0].msg);
  eq([r.qty, r.rows.length, r.headerRow], [0, 0, null], '找不到標題列不算任何東西');
}
{
  const r = parse([['亂七八糟'], ['a', 'b']]);
  eq(r.problems.map(p => p.code), ['header'], '完全不是這種檔 ⇒ header');
  eq(parse(null).problems.map(p => p.code), ['header'], 'null 不丟例外');
  eq(parse([]).problems.map(p => p.code), ['header'], '空陣列不丟例外');
}
{
  const rows = clone(SAMPLE);
  rows[5][1] = ''; rows[6][2] = '  ';   // PO、SKU 空白
  rows[7][4] = '';                      // 單價空白
  const r = parse(rows);
  ok(!r.ok, '必填空白 ⇒ ok:false');
  eq(r.problems.map(p => [p.row, p.col, p.code]), [[6, 'PO No.', 'blank'], [7, 'Sku No.', 'blank'], [8, 'Unit Price(With VAT)', 'blank']], '空白 problem 帶列號');
}
{
  const rows = clone(SAMPLE);
  rows[1][3] = '';
  const r = parse(rows);
  ok(r.ok, '品名空白不擋');
  eq(r.warnings.map(w => [w.row, w.code]), [[2, 'noName']], '品名空白只記 warning');
}

// ── 4. 同 SKU 多列合併、單價不同 ──
{
  const rows = [HDR,
    ['1', 'P1', 'S1', '甲', '100', '2', '0', '2'],
    ['1', 'P1', 'S1', '甲', '100', '3', '0', '3'],   // 同 PO 同 SKU 兩列
    ['1', 'P2', 'S1', '甲', '110', '1', '0', '1'],   // 跨 PO、改價
    ['1', 'P2', 'S2', '乙', '50', '4', '-1', '3'],   // 調整數量
  ];
  const r = parse(rows);
  ok(r.ok, '合併測試 ok', JSON.stringify(r.problems));
  eq(r.bySku.S1, { name: '甲', qty: 6, taxed: 610, units: [100, 110], pos: ['P1', 'P2'], rows: 3 }, '同 SKU 三列合併');
  eq(r.bySku.S2.qty, 3, '調整後件數');
  eq(r.warnings.map(w => w.code), ['multiPrice'], '同 SKU 不同單價 ⇒ warning');
  eq([r.qty, r.taxed, r.poCount, r.skuCount], [9, 760, 2, 2], '合計');
}

// ── 5. 其他檢查 ──
{
  const rows = clone(SAMPLE); rows[2][7] = '21';
  const r = parse(rows);
  eq(r.problems.map(p => [p.row, p.code]), [[3, 'sumMismatch']], 'Total≠Inbound+Adjust');
}
{
  const rows = clone(SAMPLE); rows[10][0] = '119610';
  const r = parse(rows);
  ok(!r.ok && r.billNo === null, '兩個帳單號碼 ⇒ ok:false、billNo null');
  eq(r.problems.map(p => p.code), ['multiBill'], 'multiBill');
}
{
  const rows = clone(SAMPLE); rows[4][5] = '1.5'; rows[4][7] = '1.5';
  eq(parse(rows).problems.map(p => [p.row, p.code]), [[5, 'notInt'], [5, 'notInt']], '數量是小數 ⇒ notInt');
  const rows2 = clone(SAMPLE); rows2[4][4] = '-104';
  eq(parse(rows2).problems.map(p => p.code), ['negPrice'], '單價負的 ⇒ negPrice');
}
{
  const rows = [['帳單明細'], [''], HDR.map(h => ' ' + h.toUpperCase() + ' '), ...SAMPLE.slice(1)];
  const r = parse(rows);
  ok(r.ok && r.headerRow === 3 && r.qty === 91, '標題列在第 3 列（大小寫、前後空白不同）也找得到', JSON.stringify(r.problems));
  eq(r.rows[0].row, 4, '列號是試算表列號');
}
{
  const shuffled = SAMPLE.map(r => [r[7], r[3], r[0], r[5], r[2], r[6], r[4], r[1]]);
  const r = parse(shuffled);
  ok(r.ok && r.taxed === 13184 && r.poCount === 7, '欄位順序打亂照樣對');
}
{
  const rows = clone(SAMPLE); rows.splice(4, 0, ['', '', '', '', '', '', '', ''], []);
  ok(parse(rows).ok && parse(rows).qty === 91, '整列空白跳過');
  const r = parse([HDR, ['', '', '', '', '', '', '', '']]);
  eq(r.problems.map(p => p.code), ['empty'], '只有標題 ⇒ empty');
}
{
  // 未稅要整張合計後再除：11 列各 1.6 元，逐列 1.6/1.05＝1.52→2、共 22；合計 17.6/1.05＝16.76→17。
  const rows = [HDR]; for (let i = 0; i < 11; i++) rows.push(['9', 'P' + i, 'S', 'x', '1.6', '1', '0', '1']);
  const r = parse(rows);
  eq([r.taxed, r.untaxed, r.tax], [17.6, 17, 0.6], '未稅是整張合計後再除（逐列先除會是 22）');
  // 浮點：0.1 元 × 3 列，分整數加總不會變 0.30000000000000004
  const r2 = parse([HDR, ['9', 'P', 'S', 'x', '0.1', '1', '0', '1'], ['9', 'P', 'S', 'x', '0.2', '1', '0', '1']]);
  eq(r2.taxed, 0.3, '金額用分加總，沒有浮點誤差');
}
eq(P.CUP_BUYOUT_MAP_SEED, { '522244896536552': 'A04-10', '522244896538361': 'H360-01' }, 'SEED 只放已確定的兩筆');

// ── 6. firebase.js：物件、位置、讀回比對 ──
{
  const objs = fb.match(/^\s*(window\.)?__cloud[A-Za-z0-9_]*\s*=/gm) || [];
  eq(objs.length, 36, '__cloud 物件 36 個');
  const i = fb.indexOf('window.__cloudCoupangBuyout = {'), ev = fb.indexOf("new Event('cloudStoreReady')");
  ok(i > 0 && i < ev, '__cloudCoupangBuyout 在 new Event( 貼入點之前');
  const body = fb.slice(i, fb.indexOf('\n  };\n', i));
  const methods = [...body.matchAll(/^    (\w+):/gm)].map(m => m[1]);
  eq(methods, ['TS', 'DELETE', 'getDoc', 'subscribe', 'writePaths'], '方法只有 getDoc／subscribe／writePaths（＋常數）');
  ok(/kpiWriteTo\(cupBuyoutRef, pairs\)/.test(body) && /getDocFromServer\(cupBuyoutRef\)/.test(body), 'writePaths 共用 kpiWriteTo、寫後從伺服器讀回');
  ok(!/__cloudCoupangBuyout\.(subscribe|writePaths|getDoc)\(/.test(fb), 'firebase.js 沒有訂閱或呼叫它（本塊不訂閱）');
  ok(!/__cloudCoupangBuyout/.test(src), 'profit.js 沒有呼叫端（本塊不接畫面）');
  // 抽 cupBuyoutSame 跑
  const a = fb.indexOf('  const cupBuyoutSame = '), b = fb.indexOf('\n  };\n', a);
  const same = new Function('KPI_TS', 'KPI_DELETE', fb.slice(a, b + 5) + '\nreturn cupBuyoutSame;');
  const TS = Symbol('ts'), DEL = Symbol('del'), S = same(TS, DEL);
  const bill = { billNo: '119609', rows: [{ po: 'P', qty: 1 }], bySku: { a: { qty: 1, units: [134] } }, deduct: null, at: TS };
  ok(S({ billNo: '119609', rows: [{ qty: 1, po: 'P' }], bySku: { a: { units: [134], qty: 1 } }, deduct: null, at: { seconds: 1 } }, bill), '讀回比對：key 順序不同、TS 有值 ⇒ 相同');
  ok(!S({ billNo: '119609', rows: [{ qty: 2, po: 'P' }], bySku: { a: { units: [134], qty: 1 } }, deduct: null, at: { seconds: 1 } }, bill), '數字不同 ⇒ 不同');
  ok(!S({ billNo: '119609', rows: [{ qty: 1, po: 'P' }], bySku: { a: { units: [134], qty: 1 } }, deduct: null }, bill), 'TS 沒寫上 ⇒ 不同');
  ok(!S({ billNo: '119609', rows: [{ qty: 1, po: 'P' }], bySku: { a: { units: [134], qty: 1 } }, deduct: null, at: 1, extra: 1 }, bill), '多出欄位 ⇒ 不同（整塊覆蓋要乾淨）');
  ok(!S(undefined, bill), '讀不到 ⇒ 不同');
  ok(S(undefined, DEL) && !S(1, DEL), 'DELETE ⇒ 要不存在');
  ok(S({ x: 1 }, { x: 1, y: DEL }), '物件裡的 DELETE 不算 key');
  ok(S('A04-10', 'A04-10') && !S('A04-10 ', 'A04-10') && !S([1, 2], [1]), '字串、陣列長度');
}

// ── 7. 本機防護計數要同步改 ──
ok(/36 個物件 \/ 56 個寫入方法/.test(fs.readFileSync(path.join(ROOT, 'CLAUDE.md'), 'utf8')), 'CLAUDE.md 寫 36 個物件 / 56 個寫入方法');

console.log((fail ? '❌' : '✅') + ' coupang-buyout：' + pass + ' 通過、' + fail + ' 失敗');
process.exit(fail ? 1 : 0);
