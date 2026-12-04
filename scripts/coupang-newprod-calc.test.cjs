// 酷澎商城「新品試算」（2026-12-04）純函式測試：node scripts/coupang-newprod-calc.test.cjs
//   從 js/profit.js 抽 CUP-PC-PURE、CUP-NP-PURE 與 cupVatOf、COUPANG_FEE_RATES，不碰瀏覽器、不碰雲端。
const fs=require('fs'), path=require('path'), assert=require('assert');
const src=fs.readFileSync(path.join(__dirname,'..','js','profit.js'),'utf8');
const cut=(a,b)=>{ const i=src.indexOf(a), j=src.indexOf(b,i); if(i<0||j<0) throw new Error('找不到 '+a); return src.slice(i,j); };
const pc=cut('CUP-PC-PURE-BEGIN','// ─── harness 抽取標記：CUP-PC-PURE-END').replace(/^[^\n]*\n/,'');
const np=cut('CUP-NP-PURE-BEGIN','// ─── harness 抽取標記：CUP-NP-PURE-END').replace(/^[^\n]*\n/,'');
const line=re=>{ const m=src.match(re); if(!m) throw new Error('找不到 '+re); return m[0]; };
const vat=line(/^function cupVatOf\(rev\)\{.*$/m), rates=line(/^const COUPANG_FEE_RATES=\{.*$/m);
const T=new Function(rates+'\n'+vat+'\n'+pc+'\n'+np+'\nreturn {cupPCCalc,cupPCFeeRate,cupVatOf,cupNPFixed,cupNPNum,cupNPSuggestPrice,cupNPEval,cupNPWhyText,cupNPFeeLabel,cupNPPricingLookup,CUP_NP_PRICING_DATE};')();
let n=0; const ok=(c,m)=>{ assert.ok(c,m); n++; };
const FR=T.cupPCFeeRate(), FX=T.cupNPFixed();
ok(Math.abs(FR-0.145)<1e-12 && FX===2,'費率 14.5%、每單 $2');
ok(T.cupNPFeeLabel(FR,FX)==='14.5%＋每單 $2','平台費說明字');

// 1) 純利率定義＝總表 r.netRate 的寫法（net＝rev−tax−cost−fee，rate＝net/rev），也＝商品彈窗 cupPCCalc
{ const cost=100, price=199, cp=10, n0=price-cp, fee=n0*FR+FX, tax=n0*5/105, net=n0-tax-cost-fee;
  const E=T.cupNPEval({cost,price,coupon:cp,targetPct:25}).calc;
  ok(Math.abs(E.rate-net/n0)<1e-12 && Math.abs(E.net-net)<1e-12 && Math.abs(E.fee-fee)<1e-12 && Math.abs(E.tax-tax)<1e-12,'定義一致');
  const P=T.cupPCCalc({cost,price,coupon:cp},FR,FX); ok(P.rate===E.rate,'跟商品彈窗同一支'); }

// 2) 手算：成本 100、券 0、目標 25% ⇒ 183（$182 不到）；成本 30、券 5 ⇒ 63
{ const a=T.cupNPSuggestPrice(100,0,0.25,FR,FX); ok(a.price===183,'手算 183，得到 '+a.price);
  ok(T.cupPCCalc({cost:100,price:182,coupon:0},FR,FX).rate<0.25,'182 不到');
  ok(T.cupNPSuggestPrice(30,5,0.25,FR,FX).price===63,'手算 63'); }

// 3) 隨機 20000 組：建議售價 ≥ 目標、少 1 元 < 目標（或已不大於券）；不會出現 NaN／Infinity
{ let seed=11; const rnd=()=>(seed=(seed*1103515245+12345)%2147483648)/2147483648;
  for(let i=0;i<20000;i++){
    const cost=Math.round((0.5+rnd()*3000)*100)/100, cp=rnd()<0.5?0:Math.round(rnd()*200), t=Math.round(rnd()*7900)/10000;   // 0～79%
    const S=T.cupNPSuggestPrice(cost,cp,t,FR,FX);
    ok(S.price!=null && Number.isInteger(S.price) && isFinite(S.rate),'有建議價 '+JSON.stringify([cost,cp,t,S]));
    const r=T.cupPCCalc({cost,price:S.price,coupon:cp},FR,FX).rate; ok(r>=t,'≥目標 '+JSON.stringify([cost,cp,t,S.price,r]));
    if(S.price-1>cp){ const r1=T.cupPCCalc({cost,price:S.price-1,coupon:cp},FR,FX).rate; ok(r1<t,'少 1 元不到 '+JSON.stringify([cost,cp,t,S.price,r1])); }
  } }

// 4) 邊界：白話說明、不出現 NaN／Infinity
{ const E=v=>T.cupNPEval(v);
  const bad=x=>JSON.stringify(x).match(/NaN|Infinity/);   // JSON 會把 NaN/Infinity 變 null，另外直接檢查數字
  const finite=o=>Object.values(o||{}).every(v=>typeof v!=='number'||isFinite(v));
  ok(E({cost:null,price:100,coupon:null,targetPct:25}).calcWhy==='cost-empty','沒成本');
  ok(E({cost:0,price:100,coupon:0,targetPct:25}).calcWhy==='cost-zero'&&E({cost:0,price:100,coupon:0,targetPct:25}).sug.why==='cost-zero','成本 0');
  ok(E({cost:-5,price:100,coupon:0,targetPct:25}).calcWhy==='cost-zero','成本負');
  ok(E({cost:50,price:null,coupon:0,targetPct:25}).calcWhy==='price-empty'&&E({cost:50,price:null,coupon:0,targetPct:25}).sug.price>0,'沒售價照樣有建議價');
  ok(E({cost:50,price:0,coupon:0,targetPct:25}).calcWhy==='price-zero','售價 0');
  ok(E({cost:50,price:30,coupon:30,targetPct:25}).calcWhy==='price-coupon','售價＝券');
  ok(E({cost:50,price:30,coupon:40,targetPct:25}).calcWhy==='price-coupon','售價＜券');
  ok(E({cost:50,price:100,coupon:-1,targetPct:25}).calcWhy==='coupon-neg','券負');
  ok(E({cost:50,price:100,coupon:0,targetPct:null}).sug.why==='target-empty','沒目標');
  ok(E({cost:50,price:100,coupon:0,targetPct:-1}).sug.why==='target'&&E({cost:50,price:100,coupon:0,targetPct:100}).sug.why==='target','目標超出範圍');
  ok(E({cost:50,price:100,coupon:0,targetPct:80.7}).sug.price>0,'80.7% 還算得到');
  ok(E({cost:50,price:100,coupon:0,targetPct:80.8}).sug.why==='target-high'&&E({cost:50,price:100,coupon:0,targetPct:95}).sug.why==='target-high','太高');
  ['cost-empty','cost-zero','coupon-neg','price-empty','price-zero','price-coupon','target-empty','target','target-high'].forEach(k=>ok(T.cupNPWhyText(k,FR).length>0 && !/NaN|Infinity|undefined/.test(T.cupNPWhyText(k,FR)),'說明字 '+k));
  ok(/80\.7%/.test(T.cupNPWhyText('target-high',FR)),'上限 80.7%');
  // 很小的售價也不會出現 NaN
  const tiny=E({cost:1,price:0.01,coupon:0,targetPct:25}); ok(tiny.calc&&finite(tiny.calc),'極小售價有限數');
  for(const v of [{cost:1e9,price:1,coupon:0,targetPct:79},{cost:0.01,price:1e9,coupon:0,targetPct:0},{cost:3,price:'x',coupon:0,targetPct:25}]){
    const x=E({cost:T.cupNPNum(v.cost),price:T.cupNPNum(v.price),coupon:v.coupon,targetPct:v.targetPct}); ok(!x.calc||finite(x.calc),'有限 '+JSON.stringify(v)); ok(!x.sug||x.sug.price==null||isFinite(x.sug.price),'建議價有限'); }
  ok(T.cupNPNum('')===null&&T.cupNPNum(' 1,234 ')===1234&&T.cupNPNum('abc')===null&&T.cupNPNum('1e400')===null&&T.cupNPNum('-3')===-3,'cupNPNum'); }

// 5) 訂價表查詢：同一家優先、本機自訂列優先、其他家、對不到；大小寫與空白
{ const data={ '生活好麻吉':[{'品項條碼':'B40-01','單品售價':3},{'品項條碼':'X1-01','單品售價':0}], '玩樂盒子':[{'品項條碼':'B40-01','單品售價':5},{'品項條碼':'J31-02','單品售價':5}],
    '森之旅':[{'品項條碼':' d12-09 ','單品售價':12}], '維克生活館':[], '商品母表':[{'品項條碼':'ZZ-01','單品售價':9}], 'MOMO':[] };
  const L=(o,pref,custom)=>T.cupNPPricingLookup(data,custom||{},o,pref);
  let r=L('B40-01','生活好麻吉'); ok(r.state==='hit'&&r.hit.price===3&&r.hit.label==='好麻吉'&&r.hit.src==='json'&&r.hit.date==='2026-07-30','同家');
  r=L('B40-01','玩樂盒子'); ok(r.hit.price===5&&r.hit.label==='玩樂','玩樂同家');
  r=L('J31-02','生活好麻吉'); ok(r.hit.label==='玩樂','找其他家');
  r=L('D12-09','生活好麻吉'); ok(r.hit.price===12&&r.hit.label==='森之旅','大小寫空白');
  ok(L('X1-01','生活好麻吉').state==='miss','售價 0 不算');
  ok(L('ZZ-01','生活好麻吉').state==='miss','商品母表不查');
  ok(L('','生活好麻吉').state==='none'&&L('  ','生活好麻吉').state==='none','沒填');
  const ts=Date.UTC(2026,10,20,20,0,0);   // 台灣 11/21 04:00
  r=L('B40-01','生活好麻吉',{ '生活好麻吉':[{__custom:true,__id:'cpy_'+ts,'品項條碼':'B40-01','單品售價':4}] }); ok(r.hit.price===4&&r.hit.src==='custom'&&r.hit.date==='2026-11-21','自訂列優先＋台灣日期');
  r=L('B40-01','生活好麻吉',{ '生活好麻吉':[{__custom:true,'品項條碼':'B40-01','單品售價':6}] }); ok(r.hit.src==='custom'&&r.hit.date===null,'自訂列沒日期');
  // window.__pricingData 合併過自訂列的情況：__custom 的列不當成 7/30 匯入列
  const merged={ '生活好麻吉':[{__custom:true,'品項條碼':'Q1-01','單品售價':8}] };
  ok(T.cupNPPricingLookup(merged,{},'Q1-01','生活好麻吉').state==='miss','合併資料裡的自訂列不冒充匯入列'); }

console.log('✓ coupang-newprod-calc：'+n+' 項通過');
