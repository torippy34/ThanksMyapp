// 緊急カバー：表計算の画面（新規アプリ開発のサーバー検討・予算案）に一瞬で切り替わる
import { load, save, settings, saveSettings } from './util.js';

const L = 'ABCDEFGHIJKLM'.split('');
const fmt = (n) => (typeof n === 'number' ? n.toLocaleString('ja-JP') : n);
// セル：文字列、数値、または { v, f(数式), c(クラス) }
const C = (v, f, c) => ({ v, f, c });

/* ---------- シート1：サーバー比較 ---------- */
const CMP = {
  title: '新規アプリ　サーバー構成比較（案）',
  head: ['評価項目', 'AWS', 'Google Cloud', 'Azure', 'さくらのクラウド', '備考'],
  rows: [
    ['構成案', 'ECS Fargate + RDS', 'Cloud Run + Cloud SQL', 'App Service + Azure DB', 'VPS + マネージドDB', 'いずれもコンテナ前提'],
    ['想定月額（千円）', 186, 162, 194, 98, '月間100万PV想定'],
    ['初期構築（人日）', 15, 12, 16, 20, 'IaC込み'],
    ['スケール性', '◎', '◎', '○', '△', 'ピーク時3倍を想定'],
    ['運用負荷', '中', '低', '中', '高', 'サーバーレス度合い'],
    ['国内リージョン', '東京・大阪', '東京・大阪', '東日本・西日本', '石狩・東京', 'DR構成可否'],
    ['SLA', '99.99%', '99.95%', '99.95%', '99.99%', ''],
    ['セキュリティ認証', 'ISMAP', 'ISMAP', 'ISMAP', 'ISMAP', '情シス要件クリア'],
    ['社内ナレッジ', '○', '△', '△', '○', '既存システムはAWS'],
    ['総合スコア', C(4.2, '=AVERAGE(B13:B19)', 'b'), C(4.5, '=AVERAGE(C13:C19)', 'b'), C(3.8, '=AVERAGE(D13:D19)', 'b'), C(3.4, '=AVERAGE(E13:E19)', 'b'), '5点満点'],
    ['判定', C('第2候補', '', 'mid'), C('第1候補', '', 'ok'), '—', '—', '12/24 部内定例で決定'],
  ],
};

/* ---------- シート2：予算案（千円） ---------- */
const BUD_ITEMS = [
  ['サーバー（本番環境）', 0, 162], ['サーバー（検証環境）', 0, 38], ['データベース', 0, 54], ['CDN・ストレージ', 0, 22],
  ['監視・ログ基盤', 120, 18], ['ドメイン・SSL', 15, 1], ['セキュリティ診断', 650, 0], ['アプリ開発（外部委託）', 9800, 0],
  ['UI/UXデザイン', 1800, 0], ['保守・運用', 0, 380],
];
function budget() {
  const rows = [];
  let s0 = 0, s1 = 0;
  BUD_ITEMS.forEach(([n, a, m], i) => {
    const r = i + 4, y = m * 12; s0 += a; s1 += y;
    rows.push([n, a, m, C(y, `=C${r}*12`), C(a + y, `=B${r}+D${r}`, 'b'), i === 7 ? '見積3社比較中' : i === 6 ? 'リリース前に1回' : '']);
  });
  const r0 = 4, r1 = BUD_ITEMS.length + 3, rs = r1 + 1;
  const sub = s0 + s1, res = Math.round(sub * 0.1);
  rows.push(C('小計', '', 'tot'), C(s0, `=SUM(B${r0}:B${r1})`, 'tot'), C(BUD_ITEMS.reduce((a, x) => a + x[2], 0), `=SUM(C${r0}:C${r1})`, 'tot'), C(s1, `=SUM(D${r0}:D${r1})`, 'tot'), C(sub, `=SUM(E${r0}:E${r1})`, 'tot'), C('', '', 'tot'));
  rows.push(['予備費（10%）', '', '', '', C(res, `=E${rs}*0.1`), 'リスク対応']);
  rows.push(C('初年度予算（案）', '', 'tot'), C('', '', 'tot'), C('', '', 'tot'), C('', '', 'tot'), C(sub + res, `=E${rs}+E${rs + 1}`, 'tot'), C('稟議上限：18,000', '', 'tot'));
  // 小計行などは1行にまとめて配列化
  const out = [];
  let cur = [];
  for (const x of rows) { if (Array.isArray(x)) { if (cur.length) { out.push(cur); cur = []; } out.push(x); } else { cur.push(x); if (cur.length === 6) { out.push(cur); cur = []; } } }
  return { title: '新規アプリ　初年度予算案（単位：千円）', head: ['費目', '初期費用', '月額', '年額', '初年度合計', '備考'], rows: out };
}

/* ---------- シート3：スケジュール ---------- */
const MON = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月'];
const PH = [['要件定義', 0, 1], ['サーバー選定・契約', 1, 1], ['基本設計', 1, 2], ['インフラ構築', 2, 2], ['アプリ開発', 3, 4], ['セキュリティ診断', 7, 1], ['受入テスト', 7, 1], ['リリース', 8, 1]];
const SCH = {
  title: '新規アプリ　開発スケジュール（2027年）',
  head: ['工程', ...MON],
  rows: PH.map(([n, s, l]) => [n, ...MON.map((_, i) => (i >= s && i < s + l ? C(' ', '', 'bar') : ''))]),
};

/* ---------- シート4：メモ ---------- */
const MEMO = {
  title: '検討メモ', head: ['No.', '論点', '担当', '期限', '状況'],
  rows: [
    [1, 'Cloud Run のコールドスタート影響を検証', '小野寺', '12/22', C('対応中', '', 'mid')],
    [2, '既存AWS環境とのSSO連携可否', '小野寺', '12/23', C('未着手', '', 'neg')],
    [3, '外部委託先の見積比較（3社）', '中村', '12/25', C('対応中', '', 'mid')],
    [4, '個人情報の保存先リージョン確認', '情シス', '12/25', C('完了', '', 'ok')],
    [5, '予算稟議の提出', '高橋', '1/8', C('未着手', '', 'neg')],
  ],
};

const SHEETS = [['サーバー比較', CMP], ['予算案', null], ['スケジュール', SCH], ['メモ', MEMO]];
let built = false, on = false, tab = 0, sel = 'B4';

function sheetHtml(sh) {
  const n = Math.max(sh.head.length, 8), cols = L.slice(0, n);
  const cell = (x, ref) => {
    const o = x && typeof x === 'object' ? x : { v: x };
    const num = typeof o.v === 'number';
    return `<td class="${num ? 'n' : ''}${o.c ? ' ' + o.c : ''}" data-c="${ref}"${o.f ? ` data-f="${o.f}"` : ''}>${o.v === undefined || o.v === '' ? '' : fmt(o.v)}</td>`;
  };
  let body = `<tr><th>1</th><td class="ttl" colspan="${n}" data-c="A1">${sh.title}</td></tr><tr><th>2</th>${cols.map((c) => `<td data-c="${c}2"></td>`).join('')}</tr>`;
  body += `<tr class="hd"><th>3</th>${cols.map((c, i) => `<td data-c="${c}3">${sh.head[i] || ''}</td>`).join('')}</tr>`;
  sh.rows.forEach((row, r) => { body += `<tr><th>${r + 4}</th>${cols.map((c, i) => cell(row[i], c + (r + 4))).join('')}</tr>`; });
  for (let r = sh.rows.length + 4; r < sh.rows.length + 18; r++) body += `<tr><th>${r}</th>${cols.map((c) => `<td data-c="${c}${r}"></td>`).join('')}</tr>`;
  return `<table class="grid"><thead><tr><th class="corner"></th>${cols.map((c) => `<th>${c}</th>`).join('')}</tr></thead><tbody>${body}</tbody></table>`;
}
function show(i) {
  tab = i;
  const el = document.getElementById('cover');
  el.querySelector('.cv-scroll').innerHTML = sheetHtml(SHEETS[i][1] || budget());
  el.querySelector('.cv-scroll').scrollTo(0, 0);
  el.querySelectorAll('.cv-tabs span').forEach((s, k) => s.classList.toggle('on', k === i));
  select(el.querySelector('td[data-c="B4"]'));
}
function build() {
  const el = document.createElement('div');
  el.id = 'cover'; el.className = 'cover'; el.hidden = true; el.setAttribute('aria-hidden', 'true');
  el.innerHTML = `<div class="cv-top"><div class="cv-file"><span class="cv-ic">表</span><span><b>新規アプリ開発_サーバー構成検討・予算案</b><small>保存済み・共有中（情報システム部・企画部）</small></span></div>
  <div class="cv-tools"><span>ファイル</span><span>ホーム</span><span>挿入</span><span>数式</span><span>データ</span><span>表示</span></div>
  <div class="cv-fx"><span class="cv-ref" id="cvRef">B4</span><span class="cv-f">fx</span><span class="cv-val" id="cvVal"></span></div></div>
  <div class="cv-scroll"></div>
  <div class="cv-tabs">${SHEETS.map(([n], i) => `<span data-t="${i}">${n}</span>`).join('')}</div>`;
  document.body.appendChild(el);
  el.addEventListener('click', (e) => {
    const t = e.target.closest('[data-t]'); if (t) { show(+t.dataset.t); return; }
    const td = e.target.closest('td[data-c]'); if (td) select(td);
  });
  built = true; show(0);
}
function select(td) {
  if (!td) return;
  const el = document.getElementById('cover');
  el.querySelectorAll('td.sel').forEach((x) => x.classList.remove('sel'));
  td.classList.add('sel'); sel = td.dataset.c;
  document.getElementById('cvRef').textContent = sel;
  document.getElementById('cvVal').textContent = td.dataset.f || td.textContent;
}
export function toggleCover(force) {
  if (!built) build();
  on = force ?? !on;
  const el = document.getElementById('cover');
  el.hidden = !on; el.setAttribute('aria-hidden', String(!on));
  document.documentElement.classList.toggle('covered', on);
  if (on) document.activeElement && document.activeElement.blur && document.activeElement.blur();
}
// 2本指で軽くタップ、または何もない所を1本指でダブルタップで切り替え
// （スクロール・ピンチ・ボタンの連打では反応しない）
const TAPPABLE = 'button,a,input,textarea,select,label,[role=switch],.ev,.story,.vcard,.chk,.cell,.bub a,.grid td';
export function initCover() {
  let start = 0, maxN = 0, moved = false, pts = {};
  const track = (e) => {
    for (const t of e.changedTouches) {
      const p = pts[t.identifier];
      if (!p) pts[t.identifier] = [t.clientX, t.clientY];
      else if (Math.hypot(t.clientX - p[0], t.clientY - p[1]) > 28) moved = true;
    }
  };
  const finish = (e) => {
    if (e.touches.length) return;
    const n = maxN, quick = Date.now() - start < 600, still = !moved;
    maxN = 0; pts = {};
    if (n === 2 && quick && still) { e.cancelable && e.preventDefault(); toggleCover(); return; }
    if (n === 1 && quick && still) single(e);
  };
  let lastTap = 0, lastXY = [0, 0];
  const single = (e) => {
    const t = e.changedTouches[0];
    if (!t || (e.target.closest && e.target.closest(TAPPABLE))) { lastTap = 0; return; }
    const now = Date.now(), near = Math.hypot(t.clientX - lastXY[0], t.clientY - lastXY[1]) < 40;
    if (now - lastTap < 350 && near) { lastTap = 0; e.cancelable && e.preventDefault(); toggleCover(); return; }
    lastTap = now; lastXY = [t.clientX, t.clientY];
  };
  document.addEventListener('touchstart', (e) => {
    if (e.touches.length === e.changedTouches.length) { start = Date.now(); moved = false; pts = {}; }
    maxN = Math.max(maxN, e.touches.length); track(e);
  }, { passive: true, capture: true });
  document.addEventListener('touchmove', track, { passive: true, capture: true });
  document.addEventListener('touchend', finish, { capture: true });
  document.addEventListener('touchcancel', finish, { capture: true });
  // iOSの拡大ジェスチャーに奪われないように
  document.addEventListener('gesturestart', (e) => { if (maxN === 2 && !moved) e.preventDefault(); });
  // アプリに戻ってきたとき、設定がオンならカバーを表示
  document.addEventListener('visibilitychange', () => { if (document.hidden && settings.coverOnReturn) toggleCover(true); });
  // キーボード：Escキー2回で切り替え（PCで開いたとき用）
  let lastEsc = 0;
  document.addEventListener('keydown', (e) => { if (e.key !== 'Escape') return; if (Date.now() - lastEsc < 400) toggleCover(); lastEsc = Date.now(); });
}
