// 登場人物とグループ
import { esc, ICON, hash } from './util.js';
import { faceSvg } from './faces.js';

// beat：その人が普段共有するニュースのジャンル
export const CAST = [
  { id: 'fujisaki', n: '藤咲 楓', s: '藤咲', a: '楓', role: '企画部', beat: '熱愛', beatLabel: '熱愛・芸能ニュース', t: 4, face: { hair: 'long', hairColor: '#4a3226', skin: 'a', bg: '#fde6ea', shirt: '#b99178', collar: '#ffffff', lash: 1, blush: 1 } },
  { id: 'sasaki', n: '佐々木 隼人', s: '佐々木', a: '隼', role: '営業部', beat: '事件', beatLabel: '事件・社会リスク', t: 0, face: { hair: 'short', hairColor: '#1f1b1a', skin: 'b', bg: '#e3ecff', shirt: '#2c3e63', collar: '#ffffff', tie: '#4a78d8' } },
  { id: 'morikawa', n: '森川 美緒', s: '森川', a: '美', role: 'マーケティング部', beat: 'SNS', beatLabel: 'SNSトレンド担当', t: 1, face: { hair: 'bob', hairColor: '#6b4630', skin: 'a', bg: '#dff3ec', shirt: '#e9dccb', lash: 1, blush: 1 } },
  { id: 'nishimura', n: '西村 拓海', s: '西村', a: '拓', role: 'マーケティング部', beat: '配信作品', beatLabel: '配信作品担当', t: 6, face: { hair: 'side', hairColor: '#3a2a22', skin: 'b', bg: '#dff1f6', shirt: '#7a8696', glasses: 1 } },
  { id: 'hayase', n: '早瀬 結衣', s: '早瀬', a: '結', role: 'マーケティング部', beat: 'ドラマ・映画', beatLabel: 'ドラマ・映画担当', t: 2, face: { hair: 'wavy', hairColor: '#9a6a46', skin: 'a', bg: '#ece6ff', shirt: '#f6d6de', lash: 1, blush: 1 } },
  { id: 'sakurai', n: '桜井 花', s: '桜井', a: '花', role: 'マーケティング部', beat: 'コスメ', beatLabel: 'コスメ担当', t: 4, face: { hair: 'bun', hairColor: '#2a211e', skin: 'a', bg: '#ffeadd', shirt: '#d9876a', collar: '#fff4ec', lash: 1, blush: 1 } },
  { id: 'mizuno', n: '水野 彩', s: '水野', a: '彩', role: 'マーケティング部', beat: 'ファッション', beatLabel: 'モード・ブランド担当', t: 2, face: { hair: 'bob', hairColor: '#1d1a1a', skin: 'a', bg: '#efe6f6', shirt: '#2b2b30', lash: 1 } },
  { id: 'ono', n: '大野 翔', s: '大野', a: '翔', role: 'マーケティング部', beat: '音楽', beatLabel: '音楽担当', t: 0, face: { hair: 'messy', hairColor: '#5b3d2b', skin: 'c', bg: '#fff3d6', shirt: '#3f8f6e' } },
  { id: 'shiraishi', n: '白石 美咲', s: '白石', a: '咲', role: '広報部', beat: '女性タレント', beatLabel: 'タレント起用担当', t: 4, face: { hair: 'long', hairColor: '#1a1617', skin: 'a', bg: '#ffe4ec', shirt: '#3d4a6b', collar: '#ffffff', lash: 1, blush: 1 } },
  { id: 'nakamura', n: '中村 健太', s: '中村', a: '健', role: '経理部', beat: '経済', beatLabel: '経済・市況', t: 7, face: { hair: 'side', hairColor: '#1d1a19', skin: 'b', bg: '#f2ece0', shirt: '#2b3550', collar: '#ffffff', tie: '#8b3a3a', glasses: 1 } },
  { id: 'onodera', n: '小野寺 陸', s: '小野寺', a: '陸', role: '情報システム部', beat: 'IT・テック', beatLabel: 'IT・セキュリティ', t: 3, face: { hair: 'short', hairColor: '#231e1c', skin: 'c', bg: '#ffeedd', shirt: '#6d7480' } },
  { id: 'takahashi', n: '高橋 誠', s: '高橋', a: '誠', role: '部長', beat: '総合', beatLabel: '事業部長・時事', t: 5, face: { hair: 'gray', hairColor: '#8a8a8e', skin: 'b', bg: '#e8edf3', shirt: '#33363d', collar: '#ffffff', tie: '#5a6e8c', brow: '#6d6d70' }, boss: true },
  { id: 'matsuda', n: '松田 直樹', s: '松田', a: '直', role: '総務部', beat: '事故', beatLabel: '事故・災害情報', t: 5, face: { hair: 'messy', hairColor: '#1f1b1a', skin: 'b', bg: '#e3ecff', shirt: '#2c3e63', collar: '#ffffff', tie: '#7a8696' } },
  { id: 'miyashita', n: '宮下 蒼', s: '宮下', a: '蒼', role: 'マーケティング部', beat: 'クリエイター', beatLabel: 'YouTuber・TikTok担当', t: 6, face: { hair: 'messy', hairColor: '#231e1c', skin: 'b', bg: '#eef0f3', shirt: '#8a8d93', glasses: 1 } },
  { id: 'ichinose', n: '一ノ瀬 玲奈', s: '一ノ瀬', a: '玲', role: 'マーケティング部', beat: 'セレブコーデ', beatLabel: 'スタイリング担当', t: 1, face: { hair: 'long', hairColor: '#2a211e', skin: 'a', bg: '#e6eefc', shirt: '#2b3550', lash: 1, blush: 1 } },
  { id: 'akiyama', n: '秋山 莉子', s: '秋山', a: '莉', role: 'マーケティング部', beat: 'プチプラ', beatLabel: 'プチプラ・量販担当', t: 4, face: { hair: 'bob', hairColor: '#5b3d2b', skin: 'a', bg: '#e3f3e6', shirt: '#ffffff', lash: 1, blush: 1 } },
];
export const person = (id) => CAST.find((c) => c.id === id) || CAST[0];

export const GROUPS = [
  { id: 'g-news', n: '業界動向共有', icon: 'news', t: 0, members: ['fujisaki', 'sasaki', 'morikawa', 'nishimura', 'hayase', 'sakurai', 'mizuno', 'ono', 'shiraishi', 'nakamura', 'onodera', 'takahashi', 'matsuda', 'miyashita', 'ichinose', 'akiyama'], pj: '業界動向共有',
    work: ['週次ニュースまとめ', '競合動向の整理'], docs: ['週次ニュースまとめ', '競合動向メモ'] },
  { id: 'g-new', n: '新規事業検討PJ', icon: 'rocket', t: 1, members: ['fujisaki', 'sasaki', 'nakamura', 'takahashi'], pj: '新規事業検討',
    work: ['市場規模の試算', '競合調査', '事業計画書のドラフト', '収支シミュレーション'], docs: ['事業計画書（ドラフト）', '市場調査レポート', '収支計画表'] },
  { id: 'g-web', n: 'Webリニューアル', icon: 'layout', t: 6, members: ['fujisaki', 'morikawa', 'nishimura', 'onodera'], pj: 'Webリニューアル',
    work: ['トップページのデザイン案', 'CMSの選定', 'サイトマップの作成', '動画コンテンツの配置'], docs: ['デザインカンプ v3', '要件定義書', 'サイトマップ'] },
  { id: 'g-mkt', n: 'マーケティング部', icon: 'mega', t: 2, members: ['morikawa', 'nishimura', 'hayase', 'sakurai', 'mizuno', 'ono', 'miyashita', 'ichinose', 'akiyama', 'sasaki', 'takahashi'], pj: 'マーケティング部',
    work: ['年末キャンペーン案', 'SNS投稿カレンダー', '動画広告のクリエイティブ', '効果測定レポート', '春の新商品プロモーション'], docs: ['キャンペーン企画書', '効果測定レポート', 'SNS運用方針'] },
  { id: 'g-chat', n: '雑談', icon: 'coffee', t: 3, members: ['fujisaki', 'sasaki', 'morikawa', 'nishimura', 'hayase', 'sakurai', 'mizuno', 'ono', 'shiraishi', 'nakamura', 'onodera', 'takahashi', 'matsuda', 'miyashita', 'ichinose', 'akiyama'], pj: '雑談', casual: true,
    work: ['お昼ごはん'], docs: ['お土産'] },
  { id: 'g-pr', n: '広報チーム', icon: 'sparkle', t: 3, members: ['shiraishi', 'morikawa', 'hayase', 'ono', 'takahashi'], pj: '広報チーム',
    work: ['プレスリリースの作成', 'CMタレントの選定', '取材対応の準備', 'ブランドムービーの企画'], docs: ['プレスリリース案', 'タレント候補リスト', '取材想定問答'] },
  // テーマ別のニュース共有グループ（ニュース中心で回す）
  { id: 'g-desk', n: 'ニュースデスク', icon: 'bell', t: 5, members: ['fujisaki', 'sasaki', 'matsuda', 'takahashi'], pj: 'ニュースデスク', newsOnly: true,
    work: ['リスク情報の整理', '週次ニュースまとめ'], docs: ['リスク情報一覧', '週次ニュースまとめ'] },
  { id: 'g-ent', n: 'エンタメ・SNS', icon: 'play', t: 2, members: ['hayase', 'morikawa', 'nishimura', 'miyashita'], pj: 'エンタメ・SNS', newsOnly: true,
    work: ['話題作のリスト更新', 'バズ投稿の分析'], docs: ['話題作リスト', 'バズ投稿まとめ'] },
  { id: 'g-style', n: 'ファッション・コスメ', icon: 'star', t: 4, members: ['mizuno', 'ichinose', 'akiyama', 'sakurai'], pj: 'ファッション・コスメ', newsOnly: true,
    work: ['シーズントレンドの整理', '撮影スタイリング案'], docs: ['トレンドボード', 'スタイリング案'] },
  { id: 'g-music', n: '音楽・タレント', icon: 'person', t: 3, members: ['ono', 'shiraishi'], pj: '音楽・タレント', newsOnly: true,
    work: ['タイアップ候補の整理', 'タレント候補の更新'], docs: ['タイアップ候補リスト', 'タレント候補リスト'] },
  { id: 'g-money', n: 'お金・AI', icon: 'building', t: 7, members: ['nakamura', 'onodera'], pj: 'お金・AI', newsOnly: true,
    work: ['制度改正の影響整理', 'AI活用ルールの見直し'], docs: ['制度改正メモ', 'AI利用ガイドライン'] },
];
// 写真が読み込めないときはイラストで代用
window.__face = (id) => faceSvg(person(id));
export const CONVS = [
  ...GROUPS.map((g) => ({ ...g, type: 'g' })),
  ...CAST.map((c) => ({ id: 'd-' + c.id, n: c.n, type: 'd', pid: c.id, t: c.t })),
];
export const conv = (id) => CONVS.find((c) => c.id === id) || CONVS[0];

export function avatar(x, size = '') {
  if (x.type === 'g') return `<span class="av sq solid t${x.t} ${size}" aria-hidden="true">${ICON[x.icon]}</span>`;
  const p = x.pid ? person(x.pid) : x;
  if (p.photo !== false && p.id) return `<span class="av photo ${size}" aria-hidden="true"><img src="img/people/${p.id}.jpg" alt="" decoding="async" onerror="this.parentNode.classList.replace('photo','face');this.outerHTML=window.__face&&window.__face('${p.id}')||''"></span>`;
  return p.face ? `<span class="av face ${size}" aria-hidden="true">${faceSvg(p)}</span>` : `<span class="av t${p.t} ${size}" aria-hidden="true">${esc(p.a)}</span>`;
}
// メール送信者など、登場人物以外のアイコン
export function senderAvatar(name, kind, size = 'm') {
  const t = hash(name) % 8;
  if (kind === 'org') return `<span class="av t${t} ${size}" aria-hidden="true">${ICON.building}</span>`;
  if (kind === 'sys') return `<span class="av t5 ${size}" aria-hidden="true">${ICON.bell}</span>`;
  if (kind === 'cal') return `<span class="av t0 ${size}" aria-hidden="true">${ICON.cal}</span>`;
  if (kind === 'news') return `<span class="av t3 ${size}" aria-hidden="true">${ICON.news}</span>`;
  const c = CAST.find((p) => name.includes(p.n));
  if (c) return avatar({ pid: c.id }, size);
  const base = name.replace(/^(\S+部|\S+室)\s+/, '').trim();
  return `<span class="av t${t} ${size}" aria-hidden="true">${esc(base.slice(0, 1))}</span>`;
}
