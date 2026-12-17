// 登場人物とグループ
import { esc, ICON, hash } from './util.js';

export const CAST = [
  { id: 'fujisaki', n: '藤咲 楓', s: '藤咲', a: '楓', role: '企画部', t: 4 },
  { id: 'sasaki', n: '佐々木 隼人', s: '佐々木', a: '隼', role: '営業部', t: 0 },
  { id: 'morikawa', n: '森川 美緒', s: '森川', a: '美', role: '広報部', t: 1 },
  { id: 'takahashi', n: '高橋 誠', s: '高橋', a: '誠', role: '部長', t: 5, boss: true },
  { id: 'onodera', n: '小野寺 陸', s: '小野寺', a: '陸', role: '情報システム部', t: 3 },
];
export const person = (id) => CAST.find((c) => c.id === id) || CAST[0];

export const GROUPS = [
  { id: 'g-news', n: '業界動向共有', icon: 'news', t: 0, genre: '総合', members: ['fujisaki', 'sasaki', 'morikawa', 'takahashi', 'onodera'], pj: '業界動向共有',
    work: ['週次ニュースまとめ', '競合動向の整理'], docs: ['週次ニュースまとめ', '競合動向メモ'] },
  { id: 'g-new', n: '新規事業検討PJ', icon: 'rocket', t: 1, genre: '経済', members: ['fujisaki', 'sasaki', 'takahashi'], pj: '新規事業検討',
    work: ['市場規模の試算', '競合調査', '事業計画書のドラフト', '顧客ヒアリングの整理'], docs: ['事業計画書（ドラフト）', '市場調査レポート', 'ヒアリング結果まとめ'] },
  { id: 'g-web', n: 'Webリニューアル', icon: 'layout', t: 6, genre: 'IT・テック', members: ['fujisaki', 'morikawa', 'onodera'], pj: 'Webリニューアル',
    work: ['トップページのデザイン案', 'CMSの選定', 'サイトマップの作成', '表示速度の改善'], docs: ['デザインカンプ v3', '要件定義書', 'サイトマップ'] },
  { id: 'g-mkt', n: 'マーケティング定例', icon: 'mega', t: 2, genre: 'エンタメ', members: ['sasaki', 'morikawa', 'takahashi'], pj: 'マーケティング定例',
    work: ['年末キャンペーン案', 'SNS投稿カレンダー', '効果測定レポート'], docs: ['キャンペーン企画書', '効果測定レポート', 'SNS運用方針'] },
];
export const CONVS = [
  ...GROUPS.map((g) => ({ ...g, type: 'g' })),
  ...CAST.map((c) => ({ id: 'd-' + c.id, n: c.n, type: 'd', pid: c.id, t: c.t })),
];
export const conv = (id) => CONVS.find((c) => c.id === id) || CONVS[0];

export function avatar(x, size = '') {
  if (x.type === 'g') return `<span class="av sq solid t${x.t} ${size}" aria-hidden="true">${ICON[x.icon]}</span>`;
  const p = x.pid ? person(x.pid) : x;
  return `<span class="av t${p.t} ${size}" aria-hidden="true">${esc(p.a)}</span>`;
}
// メール送信者など、登場人物以外のアイコン
export function senderAvatar(name, kind, size = 'm') {
  const t = hash(name) % 8;
  if (kind === 'org') return `<span class="av t${t} ${size}" aria-hidden="true">${ICON.building}</span>`;
  if (kind === 'sys') return `<span class="av t5 ${size}" aria-hidden="true">${ICON.bell}</span>`;
  if (kind === 'cal') return `<span class="av t0 ${size}" aria-hidden="true">${ICON.cal}</span>`;
  if (kind === 'news') return `<span class="av t3 ${size}" aria-hidden="true">${ICON.news}</span>`;
  const c = CAST.find((p) => name.includes(p.n));
  if (c) return `<span class="av t${c.t} ${size}" aria-hidden="true">${esc(c.a)}</span>`;
  const base = name.replace(/^(\S+部|\S+室)\s+/, '').trim();
  return `<span class="av t${t} ${size}" aria-hidden="true">${esc(base.slice(0, 1))}</span>`;
}
