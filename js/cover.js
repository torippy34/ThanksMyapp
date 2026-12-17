// 緊急カバー：2本指で軽くタップすると、表計算の画面に一瞬で切り替わる
import { load, save, settings, saveSettings } from './util.js';

const COLS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M'];
const MONTHS = ['4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'];
const ROWS = [
  ['営業部', '法人向けサービス'], ['営業部', '保守・サポート'], ['営業部', 'ライセンス'],
  ['マーケティング部', 'Web広告経由'], ['マーケティング部', 'イベント経由'], ['マーケティング部', 'SNS施策'],
  ['広報部', 'タイアップ'], ['企画部', '新規事業（試験提供）'], ['企画部', 'パートナー連携'],
  ['情報システム部', '社内利用（振替）'],
];
// 毎回同じ数字になるように、決まった計算で作る
const val = (r, c) => Math.round((1200 + ((r * 37 + c * 53) % 97) * 41 + r * 310 + c * (r % 3 ? 95 : 60)) / 10) * 10;
let built = false, on = false, sel = 'D4';

function sheetHtml() {
  const fmt = (n) => n.toLocaleString('ja-JP');
  let body = '';
  const totals = Array(MONTHS.length).fill(0);
  ROWS.forEach((row, r) => {
    const vals = MONTHS.map((_, c) => val(r, c)); vals.forEach((v, c) => { totals[c] += v; });
    const sum = vals.reduce((a, b) => a + b, 0), yoy = ((r * 7) % 19) - 4;
    body += `<tr><th>${r + 4}</th><td data-c="A${r + 4}">${row[0]}</td><td data-c="B${r + 4}">${row[1]}</td>${vals.map((v, c) => `<td class="n" data-c="${COLS[c + 2]}${r + 4}">${fmt(v)}</td>`).join('')}<td class="n b" data-c="L${r + 4}" data-f="=SUM(C${r + 4}:K${r + 4})">${fmt(sum)}</td><td class="n${yoy < 0 ? ' neg' : ''}" data-c="M${r + 4}">${yoy >= 0 ? '+' : ''}${yoy}.${(r * 3) % 10}%</td></tr>`;
  });
  const t = totals.reduce((a, b) => a + b, 0), last = ROWS.length + 4;
  body += `<tr class="tot"><th>${last}</th><td data-c="A${last}">合計</td><td data-c="B${last}"></td>${totals.map((v, c) => `<td class="n" data-c="${COLS[c + 2]}${last}" data-f="=SUM(${COLS[c + 2]}4:${COLS[c + 2]}${last - 1})">${fmt(v)}</td>`).join('')}<td class="n" data-c="L${last}" data-f="=SUM(L4:L${last - 1})">${fmt(t)}</td><td class="n" data-c="M${last}">+3.8%</td></tr>`;
  for (let r = last + 1; r <= last + 14; r++) body += `<tr><th>${r}</th>${COLS.map((c) => `<td data-c="${c}${r}"></td>`).join('')}</tr>`;
  return `<table class="grid"><thead><tr><th class="corner"></th>${COLS.map((c) => `<th>${c}</th>`).join('')}</tr>
  <tr><th>1</th><td class="ttl" colspan="13" data-c="A1">2026年度 月次売上管理（単位：千円）</td></tr>
  <tr><th>2</th>${COLS.map((c) => `<td data-c="${c}2"></td>`).join('')}</tr>
  <tr class="hd"><th>3</th><td data-c="A3">部門</td><td data-c="B3">区分</td>${MONTHS.map((m, c) => `<td class="n" data-c="${COLS[c + 2]}3">${m}</td>`).join('')}<td class="n" data-c="L3">累計</td><td class="n" data-c="M3">前年比</td></tr></thead><tbody>${body}</tbody></table>`;
}
function build() {
  const el = document.createElement('div');
  el.id = 'cover'; el.className = 'cover'; el.hidden = true; el.setAttribute('aria-hidden', 'true');
  el.innerHTML = `<div class="cv-top"><div class="cv-file"><span class="cv-ic">表</span><span><b>2026年度_月次売上管理</b><small>保存済み・共有中</small></span></div>
  <div class="cv-tools"><span>ファイル</span><span>ホーム</span><span>挿入</span><span>数式</span><span>データ</span><span>表示</span></div>
  <div class="cv-fx"><span class="cv-ref" id="cvRef">D4</span><span class="cv-f">fx</span><span class="cv-val" id="cvVal"></span></div></div>
  <div class="cv-scroll">${sheetHtml()}</div>
  <div class="cv-tabs"><span class="on">売上集計</span><span>部門別</span><span>予算対比</span><span>メモ</span></div>`;
  document.body.appendChild(el);
  el.addEventListener('click', (e) => { const td = e.target.closest('td[data-c]'); if (td) select(td); });
  built = true; select(el.querySelector('td[data-c="D4"]'));
}
function select(td) {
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
