// カレンダー：1週間のタイムスケジュール。メールの招待やチャットの日程提案から予定が入る
import { $, esc, load, save, dayKey, hm, dateJa, ICON } from './util.js';
import { openSheet, closeSheets, showTab, onTab, currentTab } from './ui.js';

const H = 52, START = 7, END = 21;           // 1時間の高さ・表示する時間帯
const WD = '日月火水木金土'; // 日曜始まり
let events = load('events', []);
let offset = 0, shown = [], rendered = false, openers = {};
export const setOpeners = (o) => { openers = o; };

/* ---------- 日付の計算 ---------- */
export function weekStart(off = 0) { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - d.getDay() + off * 7); return d; }
export function at(d, time) { const [h, m] = String(time).split(':').map(Number); const x = new Date(d); x.setHours(h, m || 0, 0, 0); return x.getTime(); }
// 「来週の◯曜」の日付
export function nextWeekday(name) { const d = weekStart(1); d.setDate(d.getDate() + WD.indexOf(name[0])); return d; }
// 次の平日（土日を飛ばす）
export function nextWorkday(from = new Date()) { const d = new Date(from); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + 1); while (d.getDay() === 0 || d.getDay() === 6) d.setDate(d.getDate() + 1); return d; }
export function dayWord(d) {
  const t = new Date(); t.setHours(0, 0, 0, 0);
  const diff = Math.round((d - t) / 86400000);
  return diff === 1 ? '明日' : diff === 2 ? '明後日' : `${WD[d.getDay()]}曜`;
}
const md = (d) => `${d.getMonth() + 1}/${d.getDate()}`;
export const evLabel = (e) => { const s = new Date(e.start); return `${md(s)}（${WD[s.getDay()]}）${hm(s)}`; };

/* ---------- 予定の登録 ---------- */
export function addEvent(ev) {
  if (!ev || events.some((e) => e.id === ev.id)) return;
  events.push(ev);
  events = events.filter((e) => e.end > Date.now() - 45 * 86400000).sort((a, b) => a.start - b.start).slice(-300);
  save('events', events);
  if (rendered && currentTab === 'calendar') render();
}
export function updateEvent(id, patch) {
  const e = events.find((x) => x.id === id); if (!e) return;
  Object.assign(e, patch); save('events', events);
  if (rendered && currentTab === 'calendar') render();
}
// 毎週の決まった予定（保存せず、表示する週ごとに作る）
function routine(ws) {
  const out = [], P = (i, k, title, s, e, place, org, tone) => { const d = new Date(ws); d.setDate(ws.getDate() + i); out.push({ id: `base-${dayKey(d)}-${k}`, title, start: at(d, s), end: at(d, e), place, org, tone, src: 'base' }); };
  for (let i = 1; i <= 5; i++) P(i, 'am', '朝会', '9:30', '9:45', 'オンライン（Teams）', '高橋 誠', 5);
  P(1, 'mtg', '部内定例', '10:00', '11:00', '会議室A（5F）', '高橋 誠', 5);
  P(3, 'mkt', 'マーケティング部 定例', '15:00', '16:00', '会議室C（7F）', '森川 美緒', 2);
  P(4, 'lunch', 'ランチミーティング', '12:00', '13:00', '社員食堂', '佐々木 隼人', 0);
  P(5, 'rev', '週次振り返り', '16:30', '17:30', 'オンライン（Teams）', '高橋 誠', 5);
  return out;
}
function weekEvents(ws) { const a = ws.getTime(), b = a + 7 * 86400000; return [...routine(ws), ...events.filter((e) => e.start >= a && e.start < b)]; }
const findEvent = (id) => shown.find((e) => e.id === id) || events.find((e) => e.id === id);

/* ---------- 重なりの整理（横に並べる） ---------- */
function lay(list) {
  list = list.map((e) => ({ ...e })).sort((a, b) => a.start - b.start || b.end - a.end);
  const res = []; let cl = [], end = 0;
  const flush = () => { const lanes = []; for (const e of cl) { let i = lanes.findIndex((t) => t <= e.start); if (i < 0) { i = lanes.length; lanes.push(0); } lanes[i] = e.end; e._l = i; } for (const e of cl) e._n = lanes.length; res.push(...cl); cl = []; };
  for (const e of list) { if (cl.length && e.start >= end) flush(); cl.push(e); end = Math.max(end, e.end); }
  flush(); return res;
}

/* ---------- 描画 ---------- */
export function render() {
  rendered = true;
  const ws = weekStart(offset), now = new Date();
  const days = [...Array(7)].map((_, i) => { const d = new Date(ws); d.setDate(ws.getDate() + i); return d; });
  $('calMonth').textContent = `${ws.getFullYear()}年${ws.getMonth() + 1}月`;
  $('calRange').textContent = `${md(days[0])}（日）〜 ${md(days[6])}（土）`;
  $('calToday').hidden = offset === 0;
  $('calHead').innerHTML = '<span></span>' + days.map((d) => `<span class="dh${dayKey(d) === dayKey() ? ' today' : ''}${d.getDay() % 6 === 0 ? ' we' : ''}"><small>${WD[d.getDay()]}</small><b>${d.getDate()}</b></span>`).join('');
  shown = weekEvents(ws);
  const hours = [...Array(END - START + 1)].map((_, i) => `<span style="top:${i * H}px">${START + i}:00</span>`).join('');
  const cols = days.map((d) => {
    const list = lay(shown.filter((e) => dayKey(new Date(e.start)) === dayKey(d)));
    const blocks = list.map((e) => {
      const s = new Date(e.start), sm = s.getHours() * 60 + s.getMinutes(), dur = Math.max(20, (e.end - e.start) / 60000);
      const top = Math.max(0, (sm - START * 60) / 60 * H), h = Math.max(20, dur / 60 * H - 2);
      const w = 100 / e._n;
      const lines = Math.max(1, Math.floor((h - (h >= 64 ? 18 : 6)) / 14));
      return `<button class="ev t${e.tone ?? 0}${e.tentative ? ' tent' : ''}${e.src !== 'base' ? ' new' : ''}" data-ev="${esc(e.id)}" style="top:${top}px;height:${h}px;left:${e._l * w}%;width:${w}%"><b style="-webkit-line-clamp:${lines}">${esc(e.title)}</b>${h >= 64 ? `<small>${hm(s)}</small>` : ''}</button>`;
    }).join('');
    const isToday = dayKey(d) === dayKey(now);
    const nowLine = isToday && now.getHours() >= START && now.getHours() < END ? `<i class="now" style="top:${((now.getHours() - START) * 60 + now.getMinutes()) / 60 * H}px"></i>` : '';
    return `<div class="dc${isToday ? ' today' : ''}${d.getDay() % 6 === 0 ? ' we' : ''}">${blocks}${nowLine}</div>`;
  }).join('');
  const keep = $('calBody').scrollTop;
  $('calBody').innerHTML = `<div class="tl">${hours}</div>${cols}`;
  $('calBody').scrollTop = keep;
  // 次の予定
  const next = [...routine(weekStart(0)), ...events].filter((e) => e.end > Date.now() && dayKey(new Date(e.start)) === dayKey()).sort((a, b) => a.start - b.start)[0];
  $('calNext').hidden = offset !== 0;
  $('calNext').innerHTML = next
    ? `<button class="nextup" data-ev="${esc(next.id)}"><span class="bar t${next.tone ?? 0}"></span><span><small>${next.start <= Date.now() ? '進行中' : `次の予定・${hm(new Date(next.start))}から`}</small><b>${esc(next.title)}</b><span>${esc(next.place || '')}</span></span>${ICON.chev}</button>`
    : `<p class="nextnone">今日の予定はもうありません</p>`;
}
function scrollToNow() {
  const h = offset === 0 ? Math.max(START, new Date().getHours() - 1) : 9;
  $('calBody').scrollTop = Math.max(0, (h - START) * H - 10);
}

/* ---------- 詳細 ---------- */
export function showEvent(id) {
  const e = findEvent(id); if (!e) return;
  const s = new Date(e.start), en = new Date(e.end);
  const src = e.src === 'mail' ? 'メールの招待' : e.src === 'chat' ? 'チャット' : '定例の予定';
  $('evBody').innerHTML = `<div class="evhead"><span class="bar t${e.tone ?? 0}"></span><div><h2>${esc(e.title)}</h2><p>${dateJa(s)}　${hm(s)}〜${hm(en)}${e.tentative ? '（仮）' : ''}</p></div></div>
  <div class="form">
   ${e.place ? `<div class="frow"><label>場所</label><span class="fv">${esc(e.place)}</span></div>` : ''}
   ${e.org ? `<div class="frow"><label>主催</label><span class="fv">${esc(e.org)}</span></div>` : ''}
   ${e.members && e.members.length ? `<div class="frow"><label>参加者</label><span class="fv">${esc(e.members.join('、'))}</span></div>` : ''}
   <div class="frow"><label>登録元</label><span class="fv">${src}</span></div>
  </div>
  ${e.mailId ? '<button class="btn sec full" data-go="mail">招待メールを開く</button>' : ''}${e.conv ? '<button class="btn sec full" data-go="chat">チャットを開く</button>' : ''}`;
  $('evBody').dataset.id = id;
  openSheet('s-event');
}
// メールやチャットから予定へ移動
export function focusEvent(id) {
  const e = findEvent(id); if (!e) return;
  const ws0 = weekStart(0).getTime();
  offset = Math.floor((e.start - ws0) / (7 * 86400000));
  showTab('calendar');
  setTimeout(() => showEvent(id), 350);
}

// 週の切り替え（スライドのアニメーション付き）
let sliding = false;
function slideWeek(dir, fromX = 0) {
  if (sliding) return; sliding = true;
  const wk = document.querySelector('#v-calendar .week'), W = wk.offsetWidth;
  wk.style.transition = 'transform .2s cubic-bezier(.4,0,1,1),opacity .2s';
  wk.style.transform = `translate3d(${-dir * W}px,0,0)`; wk.style.opacity = '.3';
  setTimeout(() => {
    offset += dir; render();
    wk.style.transition = 'none'; wk.style.transform = `translate3d(${dir * W * 0.6}px,0,0)`;
    requestAnimationFrame(() => requestAnimationFrame(() => {
      wk.style.transition = 'transform .32s cubic-bezier(.2,.8,.2,1),opacity .32s';
      wk.style.transform = ''; wk.style.opacity = '';
      setTimeout(() => { wk.style.transition = ''; sliding = false; }, 340);
    }));
  }, 200);
}
function initSwipe() {
  const wk = document.querySelector('#v-calendar .week');
  let sx = 0, sy = 0, dx = 0, mode = '';
  wk.addEventListener('touchstart', (e) => { if (sliding) return; const t = e.touches[0]; sx = t.clientX; sy = t.clientY; dx = 0; mode = ''; }, { passive: true });
  wk.addEventListener('touchmove', (e) => {
    if (sliding) return; const t = e.touches[0], mx = t.clientX - sx, my = t.clientY - sy;
    if (!mode) { if (Math.abs(mx) > 10 && Math.abs(mx) > Math.abs(my) * 1.2) mode = 'h'; else if (Math.abs(my) > 10) mode = 'v'; }
    if (mode !== 'h') return;
    e.preventDefault(); dx = mx;
    wk.style.transition = 'none'; wk.style.transform = `translate3d(${dx * 0.85}px,0,0)`;
  }, { passive: false });
  const end = () => {
    if (mode !== 'h') return; mode = '';
    if (Math.abs(dx) > Math.min(80, wk.offsetWidth * 0.2)) slideWeek(dx < 0 ? 1 : -1, dx);
    else { wk.style.transition = 'transform .25s cubic-bezier(.2,.8,.2,1)'; wk.style.transform = ''; }
  };
  wk.addEventListener('touchend', end); wk.addEventListener('touchcancel', end);
}
export function initCalendar() {
  initSwipe();
  $('calPrev').addEventListener('click', () => slideWeek(-1));
  $('calNext2').addEventListener('click', () => slideWeek(1));
  $('calToday').addEventListener('click', () => { offset = 0; render(); scrollToNow(); });
  $('v-calendar').addEventListener('click', (e) => { const b = e.target.closest('[data-ev]'); if (b) showEvent(b.dataset.ev); });
  $('evBody').addEventListener('click', (ev) => {
    const b = ev.target.closest('[data-go]'); if (!b) return;
    const e = findEvent($('evBody').dataset.id); closeSheets();
    if (b.dataset.go === 'mail' && openers.mail) { showTab('mail'); setTimeout(() => openers.mail(e.mailId), 50); }
    if (b.dataset.go === 'chat' && openers.chat) { showTab('chat'); setTimeout(() => openers.chat(e.conv), 50); }
  });
  onTab((v) => { if (v === 'calendar') { render(); requestAnimationFrame(scrollToNow); } });
  setInterval(() => { if (!document.hidden && currentTab === 'calendar') render(); }, 60000);
}
