// 資料：各グループ（部署）が担当するジャンルの記事を、グループごとに一覧にする
import { $, esc, dateJa, ICON, ago } from './util.js';
import { getGenre, cachedGenre } from './feeds.js';
import { openArticle } from './reader.js';
import { GROUPS, CAST } from './people.js';
import { laterList, markRead, removeLater, onStore, weekStats } from './store.js';

const DEPTS = GROUPS.filter((g) => g.newsOnly);
const PER = 3, SHOW = 5;               // 1人あたり3本、グループごとに最初は5本
let filter = 'all', editing = false;
const open = new Set();                // 「すべて表示」にしたグループ

// グループの記事：メンバーの担当ジャンルから新しい順に、重複なし
function itemsOf(g) {
  const seen = new Set(), out = [];
  for (const id of g.members) {
    const p = CAST.find((c) => c.id === id); if (!p) continue;
    let n = 0;
    for (const it of cachedGenre(p.beat)) { if (n >= PER) break; if (!it.title || seen.has(it.title)) continue; seen.add(it.title); out.push({ it, p }); n++; }
  }
  return out.sort((a, b) => (b.it.ts || 0) - (a.it.ts || 0));
}
const rows = [];   // タップ用：表示中の記事
function section(g) {
  const list = itemsOf(g), all = filter !== 'all' || open.has(g.id), shown = all ? list : list.slice(0, SHOW);
  const head = `<div class="dhead"><span class="av sq solid t${g.t} s" aria-hidden="true">${ICON[g.icon]}</span><b>${esc(g.n)}</b><small>${list.length ? list.length + '件' : ''}</small></div>`;
  const body = shown.length ? shown.map(({ it, p }) => { rows.push(it); return `<li><button class="cell doc" data-doc="${rows.length - 1}"><span class="dt">${esc(it.title)}</span><span class="dm">${esc(p.s)}・${esc(it.source || '')}${it.ts ? '・' + ago(it.ts) : ''}</span></button></li>`; }).join('')
    : '<li class="empty" style="padding:18px 16px">資料を読み込んでいます…</li>';
  const more = !all && list.length > SHOW ? `<li><button class="cell more" data-more="${g.id}">すべて表示（${list.length}件）</button></li>` : '';
  return head + `<ul class="group">${body}${more}</ul>`;
}
export function render() {
  rows.length = 0;
  $('docChips').innerHTML = [['all', 'すべて'], ...DEPTS.map((g) => [g.id, g.n])].map(([id, n]) => `<button class="${filter === id ? 'on' : ''}" data-f="${id}">${esc(n)}</button>`).join('');
  $('docList').innerHTML = DEPTS.filter((g) => filter === 'all' || g.id === filter).map(section).join('');
  const total = DEPTS.reduce((a, g) => a + itemsOf(g).length, 0);
  $('taskDate').textContent = `${dateJa()}・${total}件`;
  renderReport(); renderLater();
}
function renderReport() {
  const s = weekStats(), d = new Date(); d.setDate(d.getDate() - d.getDay());
  const e = new Date(d); e.setDate(d.getDate() + 6);
  const n = [['read', '読んだ資料'], ['mails', '確認したメール'], ['sent', 'チャット送信'], ['saved', '保存した資料']];
  $('report').innerHTML = `<h3><span>今週の業務レポート</span><span>${d.getMonth() + 1}/${d.getDate()}〜${e.getMonth() + 1}/${e.getDate()}</span></h3><div class="nums">${n.map(([k, l]) => `<div><b>${s[k] || 0}</b><small>${l}</small></div>`).join('')}</div>`;
}
function renderLater() {
  const L = laterList();
  $('laterList').innerHTML = L.length ? L.map((x, i) => `<li><div class="cell later${x.read ? ' done' : ''}"><button class="chk" data-lr="${i}" aria-label="既読にする">${ICON.check.replace('currentColor', '#fff')}</button><button class="taskbody" data-lo="${i}"><b>${esc(x.item.title)}</b><small>${esc(x.item.source || '')}・${ago(x.at)}に保存</small></button>${editing ? `<button class="del" data-ld="${i}">削除</button>` : `<span class="chev">${ICON.chev}</span>`}</div></li>`).join('')
    : '<li class="empty" style="padding:22px">記事画面の右上「あとで読む」で保存した資料がここに並びます</li>';
  $('laterList').querySelectorAll('.later.done .chk').forEach((b) => { b.style.background = 'var(--accent)'; b.style.borderColor = 'var(--accent)'; b.querySelector('svg').style.opacity = 1; b.querySelector('svg').style.transform = 'none'; });
}
// 担当ジャンルをまとめて読み込み、届いた順に描き直す
async function load(force) {
  const beats = [...new Set(DEPTS.flatMap((g) => g.members.map((id) => CAST.find((c) => c.id === id)?.beat)).filter(Boolean))];
  await Promise.allSettled(beats.map((b) => getGenre(b, force).then(() => render())));
  render();
}
export function initTasks() {
  render(); load(false);
  $('docChips').addEventListener('click', (e) => { const b = e.target.closest('[data-f]'); if (!b) return; filter = b.dataset.f; render(); window.scrollTo({ top: 0 }); });
  $('docList').addEventListener('click', (e) => {
    const m = e.target.closest('[data-more]'); if (m) { open.add(m.dataset.more); render(); return; }
    const d = e.target.closest('[data-doc]'); if (d) openArticle(rows[+d.dataset.doc]);
  });
  $('laterList').addEventListener('click', (e) => {
    const L = laterList();
    const r = e.target.closest('[data-lr]'); if (r) { const x = L[+r.dataset.lr]; markRead(x.item, !x.read); return; }
    const d = e.target.closest('[data-ld]'); if (d) { removeLater(+d.dataset.ld); return; }
    const o = e.target.closest('[data-lo]'); if (o) openArticle(L[+o.dataset.lo].item);
  });
  onStore(() => { renderReport(); renderLater(); });
  $('taskEdit').addEventListener('click', () => { editing = !editing; $('taskEdit').textContent = editing ? '完了' : '編集'; $('taskEdit').style.fontWeight = editing ? '600' : ''; renderLater(); });
  $('docRefresh').addEventListener('click', () => { load(true); });
}
export function resetTasks() { filter = 'all'; open.clear(); render(); }
