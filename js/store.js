// あとで読む・今週の記録（ほかの画面から共通で使う小さな保存場所）
import { load, save, dayKey } from './util.js';

const subs = new Set();
export const onStore = (fn) => subs.add(fn);
const emit = () => subs.forEach((f) => f());

/* ---------- あとで読む ---------- */
let later = load('later', []);
export const laterList = () => later;
export const isSaved = (link, title) => later.some((x) => (link && x.item.link === link) || x.item.title === title);
export function toggleLater(item) {
  if (isSaved(item.link, item.title)) later = later.filter((x) => !(x.item.title === item.title || (item.link && x.item.link === item.link)));
  else later = [{ item: { title: item.title, link: item.link, source: item.source, img: item.img, desc: item.desc, ts: item.ts }, at: Date.now(), read: false }, ...later].slice(0, 50);
  save('later', later); const on = isSaved(item.link, item.title); if (on) bump('saved'); else emit();
  return on;
}
export function markRead(item, v = true) {
  const x = later.find((y) => y.item.title === item.title); if (!x || x.read === v) return;
  x.read = v; save('later', later); emit();
}
export function removeLater(i) { later.splice(i, 1); save('later', later); emit(); }

/* ---------- 今週の記録 ---------- */
const weekKey = () => { const d = new Date(); d.setDate(d.getDate() - d.getDay()); return dayKey(d); };
let stats = load('stats', {});
export function bump(k, n = 1) {
  const w = weekKey(); if (stats.w !== w) stats = { w };
  stats[k] = (stats[k] || 0) + n; save('stats', stats); emit();
}
export const weekStats = () => (stats.w === weekKey() ? stats : {});
