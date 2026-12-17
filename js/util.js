// 共通ユーティリティ
export const $ = (id) => document.getElementById(id);
export const P = 'tm2_';
export const load = (k, d) => { try { const v = localStorage.getItem(P + k); return v ? JSON.parse(v) : d; } catch { return d; } };
export const save = (k, v) => { try { localStorage.setItem(P + k, JSON.stringify(v)); } catch {} };
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const okUrl = (u) => (/^https:\/\//.test(u || '') ? String(u) : '');
export const cut = (t, n = 24) => { t = String(t || ''); return t.length > n ? t.slice(0, n) + '…' : t; };
export const pick = (a) => a[Math.floor(Math.random() * a.length)];
export const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const hash = (s) => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
export const rng = (seed) => { let a = seed >>> 0; return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };

export const dayKey = (d = new Date()) => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
export const hm = (d) => `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
const WD = '日月火水木金土';
export const dateJa = (d = new Date()) => `${d.getMonth() + 1}月${d.getDate()}日（${WD[d.getDay()]}）`;
export function when(ts) {
  const d = new Date(ts), n = new Date();
  if (dayKey(d) === dayKey(n)) return hm(d);
  const y = new Date(n); y.setDate(n.getDate() - 1);
  if (dayKey(d) === dayKey(y)) return '昨日';
  return `${d.getMonth() + 1}/${d.getDate()}`;
}
export function dayLabel(ts) {
  const d = new Date(ts), n = new Date();
  if (dayKey(d) === dayKey(n)) return '今日';
  const y = new Date(n); y.setDate(n.getDate() - 1);
  if (dayKey(d) === dayKey(y)) return '昨日';
  return dateJa(d);
}
export function ago(ts) {
  if (!ts) return '';
  const m = Math.max(0, Math.round((Date.now() - ts) / 60000));
  return m < 1 ? 'たった今' : m < 60 ? `${m}分前` : m < 1440 ? `${Math.round(m / 60)}時間前` : `${Math.round(m / 1440)}日前`;
}
// 朝は「おはようございます」、それ以外は「お疲れさまです」
export const greet = () => (new Date().getHours() < 11 ? 'おはようございます' : 'お疲れさまです');

// 設定（表示名・自動会話）
const old = (() => { try { return JSON.parse(localStorage.getItem('tb_v1cs') || '{}'); } catch { return {}; } })();
export const settings = { me: old.me || 'あなた', auto: true, iv: 5, keywords: [{ k: 'Nissy', p: 'ono' }, { k: '松岡茉優', p: 'mizuno' }, { k: '齋藤飛鳥', p: 'mizuno' }, { k: 'ジルサンダー', p: 'mizuno' }, { k: 'Netflix', p: 'nishimura' }], ...load('settings', {}) };
export const saveSettings = () => save('settings', settings);
// 好みの見直し（2026/12）：追いかけるキーワードを足す（既に登録・削除済みなら触らない）
if (!settings.kwV2) {
  const add = [{ k: 'ジルサンダー', p: 'mizuno' }, { k: 'Netflix', p: 'fujisaki' }];
  settings.keywords = [...(settings.keywords || []), ...add.filter((a) => !(settings.keywords || []).some((x) => x.k.toLowerCase() === a.k.toLowerCase()))];
  settings.kwV2 = 1; saveSettings();
}
// 担当替え：Netflix は配信作品担当の西村さんへ
if (!settings.kwV3) { for (const x of settings.keywords || []) if (x.k.toLowerCase() === 'netflix' && x.p === 'fujisaki') x.p = 'nishimura'; settings.kwV3 = 1; saveSettings(); }

// アイコン（線の太さ・角を統一）
const s = (d, w = 20, sw = 1.9) => `<svg width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
export const ICON = {
  chev: s('<path d="M9 5l7 7-7 7"/>', 16, 2.2),
  check: s('<path d="M5 12.5l4.5 4.5L19 7.5"/>', 15, 3),
  clip: s('<path d="M20 11.5l-8 8a5 5 0 0 1-7-7l8.5-8.5a3.3 3.3 0 0 1 4.7 4.7L9.7 17.2a1.7 1.7 0 0 1-2.4-2.4L15 7.2"/>', 14, 2),
  star: `<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z"/></svg>`,
  play: `<svg width="12" height="12" viewBox="0 0 24 24" fill="#fff"><path d="M7 4.5v15l13-7.5z"/></svg>`,
  news: s('<path d="M4 5.5h12v13H6a2 2 0 0 1-2-2z"/><path d="M16 9h3.5v7.5a2 2 0 0 1-2 2H16M7.5 9h5M7.5 12.5h5M7.5 16h3"/>'),
  rocket: s('<path d="M12 15l-3-3c1.5-5 5-8 10-8 0 5-3 8.5-8 10z"/><path d="M9 12H5.5L8 8.5h4M12 15v3.5L15.5 16v-4M6.5 17.5L5 19"/>'),
  layout: s('<rect x="3.5" y="4" width="17" height="16" rx="2.5"/><path d="M3.5 9h17M9 9v11"/>'),
  mega: s('<path d="M4 10v4h3l7 4V6L7 10z"/><path d="M17.5 9.5a3.5 3.5 0 0 1 0 5"/>'),
  person: s('<circle cx="12" cy="8.5" r="3.5"/><path d="M5 19.5a7 7 0 0 1 14 0"/>'),
  bell: s('<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>'),
  building: s('<path d="M4.5 20.5V5.5l8-2v17M12.5 8.5l7 2v10"/><path d="M8 8v.01M8 11.5v.01M8 15v.01M16 13v.01M16 16.5v.01M3 20.5h18"/>'),
  coffee: s('<path d="M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5z"/><path d="M16 10.5h1.5a2.5 2.5 0 0 1 0 5H16M8.5 3.5c-.6.8.6 1.6 0 2.5M12 3.5c-.6.8.6 1.6 0 2.5"/>'),
  sparkle: s('<path d="M12 3.5l1.9 5.1 5.1 1.9-5.1 1.9L12 17.5l-1.9-5.1L5 10.5l5.1-1.9z"/><path d="M18.5 15.5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"/>'),
  cal: s('<rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 9.5h17M8 3v4M16 3v4"/>'),
};
