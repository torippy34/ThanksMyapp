// 画面遷移・通知・シートなど、見た目の共通部品
import { $, load, save } from './util.js';

/* ---------- タブ ---------- */
export const VIEWS = ['chat', 'mail', 'calendar', 'task', 'memo'];
const tabListeners = [];
export const onTab = (fn) => tabListeners.push(fn);
export let currentTab = 'chat';
export function showTab(v) {
  if (!VIEWS.includes(v)) v = 'chat';
  closeAllPanels(true);
  currentTab = v;
  for (const b of $('tabbar').children) b.classList.toggle('on', b.dataset.v === v);
  for (const el of document.querySelectorAll('.view')) el.classList.toggle('on', el.id === 'v-' + v);
  save('tab', v);
  try { if (location.hash !== '#' + v) history.replaceState(null, '', '#' + v); } catch {}
  window.scrollTo(0, 0);
  tabListeners.forEach((f) => f(v));
}
export function initTabs() {
  $('tabbar').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.v === currentTab && !stack.length) { window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    showTab(b.dataset.v);
  });
  // 大見出しが隠れたら、上部バーをすりガラスにしてタイトルを出す（iOSの大見出しと同じ動き）
  const io = new IntersectionObserver((ents) => {
    for (const en of ents) en.target.closest('.view').querySelector('.navbar').classList.toggle('compact', !en.isIntersecting);
  }, { rootMargin: '-44px 0px 0px 0px', threshold: 0 });
  document.querySelectorAll('.view .large').forEach((el) => io.observe(el));
  const v = location.hash.slice(1);
  showTab(VIEWS.includes(v) ? v : load('tab', 'chat'));
}
export function setBadge(tab, n) {
  const b = $('badge-' + tab); if (!b) return;
  b.hidden = !n; b.textContent = n > 99 ? '99+' : n;
}

/* ---------- 画面の重なり（右から押し出し、左端スワイプで戻る） ---------- */
const stack = [];
const closers = new Map();
export const panelOpen = (id) => stack.some((p) => p.id === id);
export const topPanel = () => stack[stack.length - 1]?.id;
function layout() {
  const app = $('app');
  app.classList.toggle('under', stack.length > 0);
  stack.forEach((p, i) => p.classList.toggle('under', i < stack.length - 1));
}
export function openPanel(id, onClose) {
  const p = $(id);
  if (panelOpen(id)) { // 同じ画面を開き直す場合は一番上に
    stack.splice(stack.indexOf(p), 1);
  }
  stack.push(p); p.style.zIndex = 30 + stack.length;
  if (onClose) closers.set(id, onClose);
  p.classList.add('on');
  layout();
}
export function closePanel(id, silent) {
  const p = $(id); const i = stack.indexOf(p); if (i < 0) return;
  stack.splice(i, 1); p.classList.remove('on', 'under');
  layout();
  const fn = closers.get(id); closers.delete(id);
  if (fn && !silent) fn();
  else if (fn) fn(true);
}
export function closeAllPanels(silent) { while (stack.length) closePanel(stack[stack.length - 1].id, silent); }
// パネル内に独自の「戻る」（記事→一覧など）がある場合は先にそちらを使う
function goBack(p) { if (p._back && p._back()) return; closePanel(p.id); }
// 戻るスワイプ中だけ、下の画面を見せる
function peek(p, on) { const i = stack.indexOf(p); const below = i > 0 ? stack[i - 1] : $('app'); below.classList.toggle('peek', on); if (!on) setTimeout(() => below.classList.remove('peek'), 0); }
// キーボードが出たとき、パネルを見えている範囲に合わせる（下の一覧が透けたり、入力欄が隠れたりしないように）
function fitViewport() {
  const vv = window.visualViewport; if (!vv) return;
  const set = () => {
    const r = document.documentElement.style;
    r.setProperty('--vvh', vv.height + 'px'); r.setProperty('--vvt', vv.offsetTop + 'px');
  };
  vv.addEventListener('resize', set); vv.addEventListener('scroll', set); set();
}
export function initPanels() {
  fitViewport();
  document.querySelectorAll('.panel').forEach((p) => {
    p.querySelector('[data-back]').addEventListener('click', () => goBack(p));
    // 左端からのスワイプで戻る
    let sx = 0, sy = 0, dx = 0, on = false, locked = false;
    p.addEventListener('touchstart', (e) => {
      const t = e.touches[0]; if (t.clientX > 28 || topPanel() !== p.id) return;
      sx = t.clientX; sy = t.clientY; dx = 0; on = true; locked = false;
    }, { passive: true });
    p.addEventListener('touchmove', (e) => {
      if (!on) return; const t = e.touches[0];
      const mx = t.clientX - sx, my = t.clientY - sy;
      if (!locked) { if (Math.abs(my) > Math.abs(mx) && Math.abs(my) > 8) { on = false; return; } if (mx > 8) { locked = true; p.classList.add('drag'); peek(p, true); } else return; }
      dx = Math.max(0, mx); p.style.transform = `translate3d(${dx}px,0,0)`;
    }, { passive: true });
    p.addEventListener('touchend', () => {
      if (!on) return; on = false; p.classList.remove('drag'); p.style.transform = '';
      if (locked && dx > Math.min(120, innerWidth * 0.3)) goBack(p); else if (locked) peek(p, false);
    });
  });
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (document.querySelector('.sheet.on')) closeSheets();
    else if (stack.length) goBack($(topPanel()));
  });
}

/* ---------- シート ---------- */
export function openSheet(id) { $('scrim').classList.add('on'); $(id).classList.add('on'); }
export function closeSheets() { $('scrim').classList.remove('on'); document.querySelectorAll('.sheet.on').forEach((s) => s.classList.remove('on')); }
export function initSheets() {
  $('scrim').addEventListener('click', closeSheets);
  document.querySelectorAll('.sheet [data-close]').forEach((b) => b.addEventListener('click', closeSheets));
}

/* ---------- 通知バナー・トースト ---------- */
let bt = 0, bfn = null;
export function banner(avHtml, title, text, fn) {
  $('bannerAv').innerHTML = avHtml; $('bannerTitle').textContent = title; $('bannerText').textContent = text;
  bfn = fn; const b = $('banner'); b.classList.add('on');
  clearTimeout(bt); bt = setTimeout(() => b.classList.remove('on'), 4200);
}
export function initBanner() {
  const b = $('banner');
  b.addEventListener('click', () => { b.classList.remove('on'); bfn && bfn(); });
  let sy = 0;
  b.addEventListener('touchstart', (e) => { sy = e.touches[0].clientY; }, { passive: true });
  b.addEventListener('touchmove', (e) => { if (e.touches[0].clientY - sy < -12) b.classList.remove('on'); }, { passive: true });
}
let tt = 0;
export function toast(t) { const e = $('toast'); e.textContent = t; e.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => e.classList.remove('on'), 1800); }
