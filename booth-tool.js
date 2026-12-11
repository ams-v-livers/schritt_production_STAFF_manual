// =====================================================
// BOOTH / グッズ販売・収益計算 ▽
// =====================================================
// 認証後に業務ツールとして表示するHTML・CSS・JavaScript。
// 以下のHTMLを直接編集可能。バッククォートとドル記号付きの補間は使わないこと。

window.STAFF_BOOTH_HTML = String.raw`<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>BOOTH / グッズ販売・収益計算 | しゅりっとプロダクション</title>
<!-- =====================================================
     01 / BOOTH専用デザイン ▽
====================================================== -->
<style>
:root {
  --bg:#f5f5f3;
  --ink:#292b2e;
  --muted:#62666b;
  --line:#e1e1dc;
  --gold:#c9ad79;
  --office:#64748b;
  --fee:#a1a1aa
}
* {
  box-sizing:border-box
}
body {
  margin:0;
  background:var(--bg);
  color:var(--ink);
  font:15px/1.7 system-ui,sans-serif;
  font-variant-numeric:tabular-nums
}
header {
  background:var(--ink);
  color:#fff;
  border-bottom:4px solid var(--gold);
  padding:28px 20px
}
header div,main {
  max-width:1080px;
  margin:auto
}
header small {
  color:#ebd8b2
}
h1 {
  font-size:clamp(22px,4vw,30px);
  margin:5px 0
}
h2 {
  font-size:18px;
  margin:0 0 16px
}
main {
  padding:24px 16px 48px
}
.layout {
  display:grid;
  grid-template-columns:minmax(0,1fr) minmax(0,1.2fr);
  gap:20px;
  align-items:start
}
.panel {
  background:white;
  border:1px solid var(--line);
  border-radius:14px;
  padding:22px;
  min-width:0
}
.field {
  margin:0 0 15px
}
label {
  display:block;
  font-weight:600;
  margin-bottom:5px
}
input,select,button {
  font:inherit
}
input,select {
  width:100%;
  min-width:0;
  border:1px solid #b9bab9;
  border-radius:8px;
  padding:10px 12px;
  background:white;
  color:var(--ink)
}
input:focus,select:focus,button:focus-visible {
  outline:3px solid var(--gold);
  outline-offset:2px
}
small,.muted {
  color:var(--muted);
  font-size:12px
}
.pair {
  display:grid;
  grid-template-columns:repeat(2,minmax(0,1fr));
  gap:12px
}
.rules,.tile {
  background:#f7f7f5;
  border:1px solid var(--line);
  border-radius:10px;
  padding:14px
}
.rules {
  margin:14px 0
}
.line {
  display:flex;
  justify-content:space-between;
  align-items:baseline;
  gap:12px;
  padding:7px 0;
  border-bottom:1px solid var(--line)
}
.line strong {
  text-align:right;
  overflow-wrap:anywhere
}
.hero {
  background:var(--ink);
  color:white;
  border-radius:12px;
  padding:18px;
  margin-bottom:12px
}
.hero small {
  color:#e9d9b9
}
.amount {
  font-size:clamp(24px,4vw,34px);
  font-weight:750;
  line-height:1.35;
  overflow-wrap:anywhere
}
.tile .amount {
  font-size:24px
}
.section {
  margin-top:22px
}
.net {
  padding:16px 0
}
.office {
  border-top:4px solid var(--office)
}
.liver {
  border-top:4px solid var(--gold)
}
.bar {
  display:flex;
  height:18px;
  overflow:hidden;
  border-radius:7px;
  background:#eee;
  margin:12px 0
}
.bar span {
  transition:width .18s ease
}
.bar-office {
  background:var(--office)
}
.bar-liver {
  background:var(--gold)
}
.bar-fee {
  background:var(--fee)
}
.actions {
  display:flex;
  flex-wrap:wrap;
  gap:8px;
  margin-top:18px
}
button {
  border:1px solid var(--ink);
  border-radius:8px;
  padding:10px 16px;
  cursor:pointer;
  background:var(--ink);
  color:white;
  font-weight:600
}
button.secondary {
  background:white;
  color:var(--ink)
}
button:disabled {
  opacity:.45;
  cursor:not-allowed
}
.warning {
  color:#9e2525;
  font-weight:600
}
.notes {
  margin-top:20px;
  font-size:13px;
  color:var(--muted)
}
a {
  color:#48586f
}
[hidden] {
  display:none!important
}
footer {
  text-align:center;
  color:var(--muted);
  font-size:12px;
  margin-top:24px
}
@media(max-width:760px) {
  .layout {
    grid-template-columns:1fr
  }
  .panel {
    padding:16px
  }
}
@media print {
  header {
    background:white;
    color:black;
    border-bottom:1px solid #ccc
  }
  header small {
    color:#333
  }
  body {
    background:white
  }
  .layout {
    display:block
  }
  .panel {
    border:0
  }
  .hero {
    background:white;
    color:black;
    border:1px solid #ccc
  }
  .hero small {
    color:#333
  }
  .actions,footer {
    display:none
  }
  .tile,.hero {
    break-inside:avoid
  }
}
:root[data-theme="dark"] {
  color-scheme:dark;
  --bg:#151d2a;
  --ink:#e5edf7;
  --muted:#b0bed0;
  --line:#3a495d;
  --gold:#c9ad79
}
[data-theme="dark"] .panel,[data-theme="dark"] input,[data-theme="dark"] select {
  background:#202b3c;
  color:var(--ink);
  border-color:var(--line)
}
[data-theme="dark"] .rules,[data-theme="dark"] .tile,[data-theme="dark"] .secondary {
  background:#263449;
  color:var(--ink);
  border-color:var(--line)
}
[data-theme="dark"] header,[data-theme="dark"] .hero {
  background:#101827;
  color:#fff
}
[data-theme="dark"] button:not(.secondary) {
  background:#c9ad79;
  color:#1e2632
}
</style>
</head>
<body>

<header>
<div><small>しゅりっとプロダクション / グッズ販売ツール</small><h1>BOOTH / 粗利・収益計算</h1>事務所 50％ / ライバー 50％</div>
</header>

<main>

<div class="layout">

<!-- =====================================================
     02 / 販売条件 ▽
====================================================== -->
<section class="panel" aria-labelledby="conditions">
<h2 id="conditions">01 / 販売条件</h2>

<div class="field"><label for="name">商品名（任意）</label><input id="name" placeholder="アクリルフィギュアなど"></div>

<div class="field"><label for="kind">販売区分</label><select id="kind">
<option value="digital">デジタルグッズ単体 / 30％</option>
<option value="real" selected>リアルグッズ単体 / 30％</option>
<option value="voice">リアルグッズ＋ボイス・デジタル特典 / 35％</option>
<option value="bonus">リアルグッズ＋リアルグッズ特典 / 40％</option>
</select></div>

<div id="realFields">
<div class="field"><label for="cost">pixivFACTORY製作原価 / 1個（円）</label><input id="cost" type="number" min="0" max="100000000" step="1" value="1700"></div>
</div>

<div id="digitalFields" hidden>
<div class="field"><label for="digitalPrice">希望販売価格 / 1個（円）</label><input id="digitalPrice" type="number" min="0" max="100000000" step="1" value="500"></div>

<div class="field"><label for="digitalCost">製作原価 / 1個（円）</label><input id="digitalCost" type="number" min="0" max="100000000" step="1" value="0"><small>原価がない場合は0円。希望価格が基準未満の場合は自動調整します。</small></div>
</div>

<div id="extraFields" class="field" hidden><label for="extra" id="extraLabel">特典の追加原価 / 1個（円）</label><input id="extra" type="number" min="0" max="100000000" step="1" value="0"><small>pixivFACTORYの原価に含まれない特典費用のみ入力してください。</small></div>

<div class="rules">
<div class="line"><span>基準マージン率</span><strong id="rate">30％</strong></div>

<div class="line"><span>最低マージン額</span><strong>100円</strong></div>

<div class="line"><span>販売価格の端数調整</span><strong>10円単位切り上げ</strong></div>
</div>

<div class="pair">
<div class="field"><label for="qty">販売個数</label><input id="qty" type="number" min="1" max="10000" step="1" value="1"></div>

<div class="field"><label for="boost">BOOST↑ / 1注文（円）</label><input id="boost" type="number" min="0" max="100000000" step="1" value="0"></div>
</div>

<div class="field"><label for="transfers">振込回数（1回220円）</label><input id="transfers" type="number" min="0" max="10000" step="1" value="1"></div>

<small>1注文につき1個として概算します。通常配送料は購入者負担のため除外します。</small>
<p id="adjustment" class="muted" aria-live="polite"></p>
<p id="error" class="warning" role="alert" hidden></p>
</section>

<!-- =====================================================
     03 / 計算結果 ▽
====================================================== -->
<section class="panel" aria-labelledby="results">
<h2 id="results">02 / 売上・粗利</h2>

<div id="resultBody">

<div class="hero"><small>商品販売価格 / 1個（送料別）</small>
<div class="amount" id="sale"></div>
</div>

<div class="pair">
<div class="tile"><small>マージン額 / 1個</small>
<div class="amount" id="margin"></div>
</div>

<div class="tile"><small>実際の粗利率</small>
<div class="amount" id="marginRate"></div>
</div>
</div>

<div class="section" id="details"></div>

<p class="muted" id="feeFormula"></p>

<div class="net"><small>事務所入金額 / 折半対象金額</small>
<div class="amount" id="net"></div>
<small id="netRate"></small></div>

<h2>03 / 収益分配（50％：50％）</h2>

<div class="pair">
<div class="tile office"><small>事務所取り分</small>
<div class="amount" id="office"></div>
<small id="officeRate"></small></div>

<div class="tile liver"><small>ライバー取り分</small>
<div class="amount" id="liver"></div>
<small id="liverRate"></small></div>
</div>

<div class="section"><h2>04 / 粗利に対する割合</h2>
<div class="bar" id="bar" aria-hidden="true"><span class="bar-office" id="barOffice"></span><span class="bar-liver" id="barLiver"></span><span class="bar-fee" id="barFee"></span></div>

<div id="shares"></div>
</div>

<p class="warning" id="loss" hidden>赤字のためライバー分配額は0円とし、赤字は事務所負担として仮計算しています。</p>

<div class="section"><h2>05 / 別途振込手数料</h2>
<div class="line"><span>振込手数料合計</span><strong id="transferFee"></strong></div>
<small>1回220円 / 折半金額からは差し引いていません。</small></div>

</div>

<div class="actions"><button id="copy" type="button">計算結果をコピー</button><button id="print" class="secondary" type="button">印刷 / PDF保存</button><button id="reset" class="secondary" type="button">リセット</button></div>

<p id="status" class="muted" role="status"></p>
</section>

</div>

<!-- =====================================================
     04 / 計算ルール ▽
====================================================== -->
<section class="panel notes"><h2>計算ルール</h2><p>売上 − 原価 ＝ マージン額<br>マージン額 − 販売手数料 ＝ 事務所入金額（分配原資）<br>事務所入金額を50％ずつ折半 / 別途振込手数料220円</p><p>販売手数料は小数点以下切り上げ。pixivFACTORY外の特典費用は手数料計算の基礎から除かず、分配前に原価として控除します。原価0円のデジタル商品は希望価格から計算するため粗利率は100％になります。</p><p>BOOST↑も折半、1円の端数は事務所側に計上する仮設定です。振込手数料の負担者は未確定のため別途表示します。無料配布は対象外です。入力情報は外部に送信しません。</p><a href="https://booth.pixiv.help/hc/ja/articles/115004576874" target="_blank" rel="noopener noreferrer">BOOTH公式 / 売上にかかるサービス利用料</a></section>

<footer>しゅりっとプロダクション / 収益計算ツール</footer>

</main>

<!-- =====================================================
     05 / JavaScript計算処理 ▽
====================================================== -->
<script>
const $ = id => document.getElementById(id);
const yen = n => n.toLocaleString('ja-JP') + '円';
const pct = (a, b) => b > 0 ? (a / b * 100).toFixed(2) + '％' : '—';
// =====================================================
// 01 / 販売区分・基準マージン率 ▽
// =====================================================
const rates = {
  digital:30,
  real:30,
  voice:35,
  bonus:40
};
const labels = {
  digital:'デジタルグッズ単体',
  real:'リアルグッズ単体',
  voice:'リアルグッズ＋ボイス・デジタル特典',
  bonus:'リアルグッズ＋リアルグッズ特典'
};
// =====================================================
// 02 / 販売価格・手数料・収益分配の計算 ▽
// =====================================================
function calculate({
  kind,
  cost,
  digitalCost,
  extra,
  digitalPrice,
  qty,
  boost,
  transfers
}) {
  const digital = kind === 'digital';
  const rate = rates[kind];
  const factory = digital ? 0 : cost;
  const additional = digital ? digitalCost : kind === 'voice' || kind === 'bonus' ? extra : 0;
  const totalCost = factory + additional;
  const minimum = Math.ceil(Math.max(totalCost + 100, totalCost * 100 / (100 - rate)) / 10) * 10;
  const sale = digital ? Math.ceil(Math.max(minimum, digitalPrice) / 10) * 10 : minimum;
  const margin = sale - totalCost;
  const gross = (margin + boost) * qty;
  const feeBase = digital ? sale : sale - factory;
  const unitFee = Math.ceil(((feeBase + boost) * 56 + 45000) / 1000);
  const fee = unitFee * qty;
  const booth = (sale - factory + boost) * qty - fee;
  const net = gross - fee;
  const liver = Math.floor(Math.max(0, net) / 2);
  const office = net - liver;
  return {
    kind,
    digital,
    rate,
    factory,
    additional,
    totalCost,
    sale,
    margin,
    gross,
    fee,
    booth,
    net,
    office,
    liver,
    qty,
    boost,
    transfers,
    transferFee:transfers * 220,
    minimum
  };
}
// =====================================================
// 03 / 入力値・画面表示の共通処理 ▽
// =====================================================
function read(id) {
  const e = $(id);
  if (!e.validity.valid || e.value.trim() === '') throw new Error('金額・個数は入力欄の範囲内の整数で入力してください。');
  return Number(e.value);
}
function text(id, value) {
  $(id).textContent = value;
}
function lines(id, items) {
  $(id).replaceChildren(...items.map(([label, value])=> {
    const row=document.createElement('div');
    row.className='line';
    const a=document.createElement('span');
    a.textContent=label;
    const b=document.createElement('strong');
    b.textContent=value;
    row.append(a, b);
    return row;
  }));
}
let report = '';
// =====================================================
// 04 / 計算結果の表示 ▽
// =====================================================
function render() {
  const kind = $('kind').value,
  digital = kind === 'digital';
  const bonus = kind === 'voice' || kind === 'bonus';
  $('realFields').hidden=digital;
  $('digitalFields').hidden=!digital;
  $('extraFields').hidden=!bonus;
  text('extraLabel', kind==='voice'?'ボイス・デジタル特典の追加原価 / 1個（円）':'リアル特典の追加原価・別途発送費 / 1個（円）');
  text('rate', rates[kind]+'％');
  try {
    const x=calculate({
      kind,
      cost:digital?0:read('cost'),
      digitalCost:digital?read('digitalCost'):0,
      extra:bonus?read('extra'):0,
      digitalPrice:digital?read('digitalPrice'):0,
      qty:read('qty'),
      boost:read('boost'),
      transfers:read('transfers')
    });
    $('error').hidden=true;
    $('resultBody').hidden=false;
    $('copy').disabled=false;
    $('print').disabled=false;
    const grossRate=pct(x.margin, x.sale);
    text('adjustment', digital&&x.sale>Number($('digitalPrice').value)?'基準マージン・最低100円・10円単位切り上げにより希望価格を調整しました。':!digital&&x.totalCost*x.rate/(100-x.rate)<100?'最低マージン100円を適用しています。':'');
    text('sale', yen(x.sale));
    text('margin', yen(x.margin));
    text('marginRate', grossRate);
    const details=[['商品売上総額', yen(x.sale*x.qty)], ['製作原価合計', yen(x.totalCost*x.qty)], ['BOOST↑合計', yen(x.boost*x.qty)], ['マージン額合計（BOOST↑込み）', yen(x.gross)], ['BOOTH販売手数料', yen(x.fee)], ['粗利に対する販売手数料率', pct(x.fee, x.gross)]];
    if(x.additional>0)details.push(['BOOTH受取金額', yen(x.booth)], ['別途制作・特典費用', yen(x.additional*x.qty)]);
    lines('details', details);
    text('feeFormula', (digital?'商品価格':'pixivFACTORY上のマージン')+' × 5.6％ ＋ 45円 / BOOST↑にも5.6％ / 小数点以下切り上げ');
    text('net', yen(x.net));
    text('netRate', '粗利比：'+pct(x.net, x.gross));
    text('office', yen(x.office));
    text('liver', yen(x.liver));
    text('officeRate', '粗利比：'+pct(x.office, x.gross));
    text('liverRate', '粗利比：'+pct(x.liver, x.gross));
    const shares=[['事務所取り分', yen(x.office)+' / '+pct(x.office, x.gross)], ['ライバー取り分', yen(x.liver)+' / '+pct(x.liver, x.gross)], ['販売手数料', yen(x.fee)+' / '+pct(x.fee, x.gross)]];
    lines('shares', shares);
    $('bar').hidden=x.net<0||x.gross<=0;
    $('loss').hidden=x.net>=0;
    [['barOffice', x.office], ['barLiver', x.liver], ['barFee', x.fee]].forEach(([id, v])=> {
      $(id).style.width=Math.max(0, Math.min(100, v/x.gross*100))+'%';
    });
    text('transferFee', yen(x.transferFee));
    report=[['商品名', $('name').value||'未入力'], ['販売区分', labels[kind]], ['基準マージン率', x.rate+'％'], ['最低マージン額', '100円'], ['端数調整', '10円単位切り上げ'], ['製作原価 / 1個', yen(x.totalCost)], ['販売価格 / 1個', yen(x.sale)], ['マージン額 / 1個', yen(x.margin)], ['粗利率', grossRate], ['販売個数', x.qty+'個'], ...details, ['事務所入金額 / 折半対象金額', yen(x.net)], ...shares, ['別途振込手数料', yen(x.transferFee)]].map(([k, v])=>k+'：'+v).join('\n');
    report='【BOOTH / グッズ販売・収益計算】\n'+report+'\n※1注文1個 / 振込手数料は別途';
  } catch(e) {
    text('error', e.message);
    $('error').hidden=false;
    $('resultBody').hidden=true;
    $('copy').disabled=true;
    $('print').disabled=true;
    report='';
  }
}
// =====================================================
// 05 / 自動計算・コピー・印刷・リセット ▽
// =====================================================
document.querySelectorAll('input,select').forEach(e=> {
  e.addEventListener('input', render);
  e.addEventListener('change', render);
});
$('copy').addEventListener('click', async()=> {
  try {
    await navigator.clipboard.writeText(report);
    text('status', '計算結果をコピーしました。');
  }
  catch(e) {
    const t=document.createElement('textarea');
    t.value=report;
    document.body.append(t);
    t.select();
    let ok=false;
    try {
      ok=document.execCommand('copy');
    }catch(_){}if(ok) {
      t.remove();
      text('status', '計算結果をコピーしました。');
    }else {
      text('status', '自動コピーできません。下の選択済みテキストを手動でコピーしてください。');
      t.setAttribute('aria-label', '計算結果');
      t.style.width='100%';
      $('status').after(t);
      t.select();
    }
  }
});
$('print').addEventListener('click', ()=>window.print());
$('reset').addEventListener('click', ()=> {
  Object.entries({
    name:'',
    kind:'real',
    cost:'1700',
    digitalCost:'0',
    digitalPrice:'500',
    extra:'0',
    qty:'1',
    boost:'0',
    transfers:'1'
  }).forEach(([k, v])=> {
    $(k).value=v;
  });
  text('status', '');
  render();
});
render();
</script>
<script>
// =====================================================
// 06 / 親画面のテーマ切替 ▽
// =====================================================
window.addEventListener("message", e=> {
  if(e.source!==parent||e.data?.type!=="staff-theme"||!["light", "dark"].includes(e.data.theme))return;
  document.documentElement.dataset.theme=e.data.theme;
});
</script></body>
</html>`;
