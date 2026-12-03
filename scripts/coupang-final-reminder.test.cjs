// 酷澎訂單檔「暫定版／最終版」提示（2026-12-03）純函式測試：node scripts/coupang-final-reminder.test.cjs
//   從 js/profit.js 抽 CUP-FINAL-PURE-BEGIN/END。資料全是合成的；不碰瀏覽器、不碰雲端。
//   時間一律用「台灣時間」寫（tw()），所以跑測試的電腦在哪個時區都一樣。
'use strict';
const fs=require('fs'), path=require('path'), assert=require('assert');
const src=fs.readFileSync(path.join(__dirname,'..','js','profit.js'),'utf8').replace(/\r\n/g,'\n');
const css=fs.readFileSync(path.join(__dirname,'..','css','profit.css'),'utf8');
const between=(a,b)=>{ const i=src.indexOf(a), j=src.indexOf(b,i); if(i<0||j<0) throw new Error('找不到 '+a); if(src.indexOf(a,i+1)>=0) throw new Error('標記重複 '+a); return src.slice(i,j+b.length); };
const pure=between('/* ═══ CUP-FINAL-PURE-BEGIN','/* ═══ CUP-FINAL-PURE-END ═══ */');
const T=new Function(pure+'\nreturn { cupFinalCutoff, cupFinalState, cupFinalYm, cupFinalMD, cupFinalReminders, cupFinalText, cupFinalReminderHtml, cupFinalOverviewText };')();
let n=0; const ok=(c,m)=>{ assert.ok(c,m); n++; }; const eq=(a,b,m)=>{ assert.deepStrictEqual(a,b,m); n++; };
const tw=(y,mo,d,h,mi,s,ms)=>Date.UTC(y,mo-1,d,h||0,mi||0,s||0,ms||0)-8*3600*1000;   // 台灣時間 → 毫秒
const R=(now,tsMap)=>T.cupFinalReminders(now, m=>(m in tsMap)?tsMap[m]:null);
const lv=list=>list.map(r=>r.level+':'+r.month);

// ── 純函式區段不碰 DOM／Store／localStorage／Date.now ──
ok(!/document\.|Store\.|localStorage|Date\.now|window\./.test(pure.replace(/\/\*[\s\S]*?\*\//g,'')),'純函式區段沒有外部依賴');

// ── cutoff：下個月 25 號 00:00（台灣）；跨年、2 月 ──
eq(T.cupFinalCutoff('2026-11'), tw(2026,12,25), '11 月 ⇒ 12/25');
eq(T.cupFinalCutoff('2026-12'), tw(2027,1,25), '12 月 ⇒ 隔年 1/25（跨年）');
eq(T.cupFinalCutoff('2027-01'), tw(2027,2,25), '1 月 ⇒ 2/25');
eq(T.cupFinalCutoff('2026-10'), tw(2026,11,25), '10 月 ⇒ 11/25');
eq(T.cupFinalCutoff('2026/10'), null, '格式不對 ⇒ null');
eq(T.cupFinalCutoff(''), null, '空字串 ⇒ null');

// ── 狀態：差 1 毫秒的邊界 ──
const c11=tw(2026,12,25);
eq(T.cupFinalState('2026-11', c11-1), 'provisional', 'cutoff 前 1 毫秒 ⇒ 暫定');
eq(T.cupFinalState('2026-11', c11), 'final', '剛好 cutoff ⇒ 最終');
eq(T.cupFinalState('2026-11', 0), 'none', 'ts 0 ⇒ 不判斷');
eq(T.cupFinalState('2026-11', null), 'none', '沒有 ts ⇒ 不判斷');
eq(T.cupFinalState('2026-11', undefined), 'none', 'ts undefined ⇒ 不判斷');
// 實例：露營館 2026-10 重傳在 11/25 14:08 ⇒ 最終；離線備份裡的 11/18 ⇒ 暫定
eq(T.cupFinalState('2026-10', tw(2026,11,25,14,8)), 'final', '露營館 10 月 11/25 14:08 ⇒ 最終');
eq(T.cupFinalState('2026-10', tw(2026,11,18,17,32)), 'provisional', '露營館 10 月 11/18 ⇒ 暫定');

// ── 台灣時間的「這個月」 ──
eq(T.cupFinalYm(tw(2026,12,1,0,0), 1), '2026-11', '12/1 00:00（台灣）的上個月是 11 月');
eq(T.cupFinalYm(tw(2026,12,1,0,0)-1, 1), '2026-10', '11/30 23:59:59.999（台灣）的上個月是 10 月（UTC 已經是 11/30 下午也一樣）');
eq(T.cupFinalYm(tw(2027,1,26), 1), '2026-12', '2027-01-26 的上個月＝2026-12（跨年）');
eq(T.cupFinalYm(tw(2027,1,26), 2), '2026-11', '2027-01-26 的上上個月＝2026-11');
eq(T.cupFinalYm(tw(2027,2,3), 2), '2026-12', '2027-02-03 的上上個月＝2026-12');

// ── 上個月：25 號前灰、25 號後黃；邊界 ──
eq(lv(R(tw(2026,12,10), {'2026-11':tw(2026,12,6)})), ['note:2026-11'], '12/10、11 月暫定 ⇒ 灰');
eq(lv(R(c11-1, {'2026-11':tw(2026,12,6)})), ['note:2026-11'], '12/24 23:59:59.999 ⇒ 還是灰');
eq(lv(R(c11, {'2026-11':tw(2026,12,6)})), ['warn:2026-11'], '12/25 00:00 ⇒ 黃');
eq(lv(R(tw(2026,12,31,23,59), {'2026-11':tw(2026,12,6)})), ['warn:2026-11'], '12/31 仍黃');
eq(lv(R(tw(2026,12,26), {'2026-11':tw(2026,12,25,9)})), [], '已重傳（12/25 之後）⇒ 不提示');
eq(lv(R(tw(2026,12,26), {})), [], '沒有報表 ⇒ 不提示');
eq(lv(R(tw(2026,12,26), {'2026-11':0})), [], 'ts 0 ⇒ 不提示');
// 用 UTC 看已經是 12/24 下午、台灣是 12/24 23:59 ⇒ 還是灰
{ const now=Date.UTC(2026,11,24,15,59); eq(lv(R(now,{'2026-11':tw(2026,12,6)})), ['note:2026-11'], '台灣 12/24 23:59（UTC 15:59）⇒ 灰'); }
// 台灣 12/25 00:30＝UTC 12/24 16:30 ⇒ 已經黃（不能用 UTC 日期判斷）
{ const now=Date.UTC(2026,11,24,16,30); eq(lv(R(now,{'2026-11':tw(2026,12,6)})), ['warn:2026-11'], '台灣 12/25 00:30（UTC 還是 12/24）⇒ 黃'); }

// ── 上上個月（Gini 定案 A）：1～24 號、cutoff 已過且暫定 ⇒ 黃 ──
eq(lv(R(tw(2026,12,3), {'2026-10':tw(2026,11,18)})), ['warn:2026-10'], '12/3、10 月暫定 ⇒ 黃');
eq(lv(R(tw(2026,12,3), {'2026-10':tw(2026,11,25,14,8)})), [], '12/3、10 月已是最終 ⇒ 不提示');
eq(lv(R(tw(2026,12,3), {'2026-10':tw(2026,11,18),'2026-11':tw(2026,12,2)})), ['warn:2026-10','note:2026-11'], '12/3：10 月黃＋11 月灰，黃在前');
eq(lv(R(tw(2026,12,3), {'2026-10':tw(2026,11,26),'2026-11':tw(2026,12,2)})), ['note:2026-11'], '12/3：10 月最終、11 月灰');
eq(lv(R(c11-1, {'2026-10':tw(2026,11,18)})), ['warn:2026-10'], '12/24 23:59:59.999 仍看 10 月');
eq(lv(R(c11, {'2026-10':tw(2026,11,18),'2026-11':tw(2026,12,26)})), [], '12/25 起不看 10 月（11 月已最終）');
eq(lv(R(c11, {'2026-10':tw(2026,11,18),'2026-11':tw(2026,12,6)})), ['warn:2026-11'], '12/25 起只看 11 月');
// 更早的月份一律不提示
eq(lv(R(tw(2026,12,3), {'2026-09':tw(2026,10,5),'2026-08':tw(2026,9,1),'2026-06':tw(2026,9,9)})), [], '9 月以前暫定 ⇒ 不提示');
eq(lv(R(tw(2026,12,26), {'2026-10':tw(2026,11,18)})), [], '12/26：10 月已經是上上上個月 ⇒ 不提示');
// 跨年：2027-01 的上上個月是 2026-11、上個月是 2026-12
eq(lv(R(tw(2027,1,10), {'2026-11':tw(2026,12,6),'2026-12':tw(2027,1,6)})), ['warn:2026-11','note:2026-12'], '2027/1/10：11 月黃、12 月灰');
eq(lv(R(tw(2027,1,24,23,59), {'2026-12':tw(2027,1,6)})), ['note:2026-12'], '2027/1/24 23:59：12 月灰');
eq(lv(R(tw(2027,1,25), {'2026-12':tw(2027,1,6)})), ['warn:2026-12'], '2027/1/25：12 月黃（跨年 cutoff）');
eq(lv(R(tw(2027,1,25), {'2026-12':tw(2027,1,25)})), [], '2027/1/25 00:00 重傳 ⇒ 最終');
eq(lv(R(tw(2027,2,3), {'2026-12':tw(2027,1,6)})), ['warn:2026-12'], '2027/2/3：上上個月 12 月仍黃');

// ── 文字 ──
{ const [w,g]=R(tw(2026,12,3), {'2026-10':tw(2026,11,18,17,32),'2026-11':tw(2026,12,6,1)});
  eq(T.cupFinalText(w), '10 月訂單檔目前是 11/18 上傳的暫定版，請重新下載上傳最終版（Wing 我的訂單 → 配送完成 → 期間設定 → 下載 Excel）', '黃字文字');
  eq(T.cupFinalText(g), '11 月訂單檔是暫定版（12/6 上傳），12/25 後請重傳最終版', '灰字文字');
  const h=T.cupFinalReminderHtml([w,g]);
  ok(h.indexOf('class="mm-banner mm-banner-warn cup-final-warn"')>=0 && h.indexOf('class="cup-final-note"')>=0, 'class 正確');
  ok(!/style=/.test(h), '沒有 inline style');
  ok(!/賣場/.test(h), '不用「賣場」');
  eq(T.cupFinalReminderHtml([]), '', '沒有提示 ⇒ 空字串');
  const ov=T.cupFinalOverviewText([w,g], '玩樂');
  eq(ov.length, 1, '總表只要黃字');
  eq(ov[0], '玩樂 10 月訂單檔還是暫定版（11/18 上傳），10 月的合計數字會再變；到該通路「訂單明細」重新上傳最終版後會更新。', '總表文字（寫月份，不寫「這個月」）');
  ok(!/賣場/.test(ov[0]), '總表不用「賣場」'); }
// 上傳日期用台灣日期：台灣 12/6 01:00＝UTC 12/5 17:00
eq(T.cupFinalMD(tw(2026,12,6,1)), '12/6', '上傳日期是台灣日期');
// 跨年 cutoff 的日期文字
{ const [g]=R(tw(2027,1,10), {'2026-12':tw(2027,1,6)}); eq(T.cupFinalText(g), '12 月訂單檔是暫定版（1/6 上傳），1/25 後請重傳最終版', '跨年灰字'); }

// ── 原始碼：舊提示已拿掉、新提示放在 cupRenderShop；樣式在 css ──
ok(src.indexOf('_cupStaleWarnHtml(')<0, '舊的 _cupStaleWarnHtml 已移除（沒有定義也沒有呼叫）');
ok(src.indexOf('cup-freshwarn')<0, '舊的 #cup-freshwarn 已移除');
{ const i=src.indexOf('\nfunction cupRenderShop('), j=src.indexOf('\n}\n',i), body=src.slice(i,j);
  ok(body.indexOf('id="cup-final-${shop}" class="cup-final"')>=0 && body.indexOf('cupFinalReminderHtml(_cupFinalList(shop))')>=0, 'cupRenderShop 放了 #cup-final'); }
{ const i=src.indexOf('\nfunction cupRenderOverview('), j=src.indexOf('\n}\n',i), body=src.slice(i,j);
  ok(body.indexOf('cupFinalOverviewText(_cupFinalList(sh)')>=0, '酷澎｜總表推黃字'); }
ok(/\.cup-final-note\{[^}]*color:var\(--text-muted\)/.test(css) && /\.cup-final:empty\{display:none;\}/.test(css), 'css 有 .cup-final／.cup-final-note');
ok(/if\(typeof location!=='undefined' && \/\^\(localhost\|127\\\.0\\\.0\\\.1\)\$\/\.test\(location\.hostname\)\)\{\n  \/\/ __cupFinalMockNow/.test(src), '__cupFinalMockNow 只在 localhost 定義');

console.log('coupang-final-reminder：'+n+' 項全部通過');
