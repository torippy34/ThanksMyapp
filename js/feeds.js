// ニュース・記事本文・動画の取得（すべて端末内にキャッシュ）
import { load, save, okUrl } from './util.js';

const YH = (t) => `https://news.yahoo.co.jp/rss/topics/${t}.xml`;
export const FEEDS = {
  '総合': [YH('top-picks'), YH('domestic'), 'https://toyokeizai.net/list/feed/rss'],
  'IT・テック': [YH('it'), 'https://www.gizmodo.jp/index.xml', 'https://gigazine.net/news/rss_2.0/'],
  '経済': [YH('business'), 'https://toyokeizai.net/list/feed/rss'],
  'エンタメ': [YH('entertainment'), 'https://realsound.jp/feed'],
  'スポーツ': [YH('sports')],
  'ゲーム': ['https://automaton-media.com/feed/', 'https://www.4gamer.net/rss/index.xml'],
  'ライフ': ['https://www.lifehacker.jp/feed/index.xml', YH('science')],
  'SNS': ['https://gaiax-socialmedialab.jp/feed', 'https://markezine.jp/rss/new/20/index.xml', YH('it'), YH('entertainment'), 'https://gigazine.net/news/rss_2.0/'],
  '動画': ['https://av.watch.impress.co.jp/data/rss/1.0/avw/feed.rdf', YH('entertainment'), 'https://realsound.jp/feed', 'https://www.gizmodo.jp/index.xml', YH('it')],
  'コスメ': ['https://www.wwdjapan.com/feed', 'https://www.fashion-press.net/news/rss', YH('entertainment'), YH('business'), 'https://www.lifehacker.jp/feed/index.xml'],
  'ファッション': ['https://www.wwdjapan.com/feed', 'https://www.fashion-press.net/news/rss', YH('entertainment'), YH('business')],
  '音楽': ['https://realsound.jp/feed', 'https://natalie.mu/music/feed/news', YH('entertainment')],
  '女性タレント': ['https://mdpr.jp/rss/export/mdpr-topics.xml', YH('entertainment'), 'https://realsound.jp/feed'],
  // ニュースデスク（総合を分担）
  '事件': [YH('domestic'), YH('top-picks')],
  '事故': [YH('domestic'), YH('top-picks')],
  '熱愛': [YH('entertainment'), 'https://mdpr.jp/rss/export/mdpr-topics.xml'],
  // エンタメ・SNS
  'ドラマ・映画': [YH('entertainment'), 'https://realsound.jp/feed', 'https://mdpr.jp/rss/export/mdpr-topics.xml'],
  '配信作品': ['https://av.watch.impress.co.jp/data/rss/1.0/avw/feed.rdf', YH('entertainment'), 'https://realsound.jp/feed', 'https://www.gizmodo.jp/index.xml'],
  'クリエイター': [YH('entertainment'), YH('it'), 'https://gaiax-socialmedialab.jp/feed', 'https://realsound.jp/feed'],
  // ファッション・コスメ
  'セレブコーデ': ['https://mdpr.jp/rss/export/mdpr-topics.xml', 'https://www.fashion-press.net/news/rss', 'https://www.wwdjapan.com/feed', YH('entertainment')],
  'プチプラ': ['https://www.fashion-press.net/news/rss', 'https://www.wwdjapan.com/feed', YH('business'), 'https://www.lifehacker.jp/feed/index.xml'],
};
// 会社の端末で開いても困らないよう、どのジャンルでも除外する記事
const NG_ALL = /グラビア|水着|ビキニ|写真集|下着|ランジェリー|袋とじ/;
// 一般ニュースからテーマに合う記事だけを拾うためのキーワード（専門の配信元の記事はそのまま使う）
const TOPIC = {
  'SNS': { re: /SNS|Ｘ|旧Twitter|ツイッター|Twitter|インスタ|Instagram|TikTok|ティックトック|Threads|LINE|インフルエンサー|炎上|バズ|フォロワー|投稿|ハッシュタグ|ショート動画|ソーシャル/, keep: /socialmedialab|markezine/ },
  'コスメ': { re: /コスメ|化粧品|メイク|リップ|スキンケア|美容|ファンデ|香水|フレグランス|ネイル|アイシャドウ|美容液|日焼け止め|ビューティ|ヘアケア/ },
  'ファッション': { re: /ファッション|コーデ|アパレル|コレクション|ブランド|ユニクロ|GU|ZARA|スニーカー|ジャケット|コート|バッグ|着こなし|ランウェイ|ウェア|古着/ },
  '音楽': { re: /音楽|新曲|シングル|アルバム|ライブ|ツアー|楽曲|MV|ミュージック|歌手|バンド|紅白|フェス|チャート|Billboard|オリコン|主題歌|配信リリース/, keep: /natalie/ },
  '女性タレント': { re: /女優|アイドル|モデル|アンバサダー|起用|主演|ミューズ|イメージキャラクター|CM出演|ヒロイン|乃木坂|櫻坂|日向坂|AKB|ガールズ|女性タレント|歌姫|美女|アナウンサー|声優/,
    ng: /グラビア|水着|ビキニ|セクシー|写真集|下着|ランジェリー|離婚|逮捕|死去|訃報|亡くな|不倫|事故|容疑/ },
  // 好みの見直し：総合・経済・ITは「知っておく枠」として絞り込む
  '総合': { re: /税|社会保険|年金|物価|値上げ|金利|円安|円高|給付|制度|改正|義務化|最低賃金|賃上げ|地震|台風|大雪|豪雨|運休|警報|首相|内閣|選挙|国会|政府|法案|万博|五輪|気象|感染|AI/,
    ng: /逮捕|容疑|殺害|殺人|死亡|事故|不倫|離婚|熱愛|交際|破局|炎上|書類送検|暴行|詐欺|盗/ },
  '経済': { re: /税|社会保険|年金|物価|値上げ|値下げ|金利|日銀|円安|円高|給付|手当|補助金|制度|改正|最低賃金|賃上げ|ボーナス|NISA|iDeCo|保険料|電気代|ガス代|ガソリン|家計|住宅ローン|ふるさと納税|消費税|インボイス/ },
  'IT・テック': { re: /AI|人工知能|生成AI|ChatGPT|OpenAI|Anthropic|Claude|Gemini|Copilot|LLM|大規模言語モデル|AIエージェント/ },
  '事件': { re: /逮捕|容疑|事件|送検|起訴|判決|捜査|詐欺|窃盗|強盗|被害届|不正|横領|情報流出|サイバー攻撃/, ng: /わいせつ|性的|性被害|盗撮/ },
  '事故': { re: /事故|衝突|火災|転落|脱線|運休|遅延|運転見合わせ|故障|災害|地震|津波|台風|豪雨|大雪|停電|断水|搬送|避難/ },
  '熱愛': { re: /熱愛|交際|結婚|入籍|離婚|破局|不倫|密会|デート|お泊まり|妊娠|第1子|第一子|出産|恋人|カップル|プロポーズ/, ng: /わいせつ|性的/ },
  'ドラマ・映画': { re: /ドラマ|映画|主演|キャスト|公開|興行|朝ドラ|大河|月9|劇場版|続編|実写化|クランクイン|予告|出演決定/ },
  '配信作品': { re: /Netflix|ネトフリ|Prime Video|アマプラ|Disney\+|ディズニープラス|U-NEXT|Hulu|ABEMA|TVer|Lemino|独占配信|配信開始|配信決定|シーズン/, keep: /av\.watch/ },
  'クリエイター': { re: /YouTuber|ユーチューバー|YouTube|VTuber|Vtuber|ホロライブ|にじさんじ|TikTok|ティックトック|TikToker|インフルエンサー|配信者|ショート動画|登録者|再生回数/ },
  'セレブコーデ': { re: /私服|コーデ|着こなし|スタイリング|オフショット|衣装|ドレス|ルック|ファッション|美脚|スタイル抜群|おしゃれ|オシャレ/ },
  'プチプラ': { re: /ユニクロ|UNIQLO|GU|ジーユー|ZARA|しまむら|無印|H&M|プチプラ|ワークマン|3COINS|スリーコインズ|ダイソー|100均|ニトリ|コラボ/ },
  // ゲームはスマホのみ（据え置き・携帯機・PCは除外）
  'ゲーム': { re: /スマホ|スマートフォン|アプリ|iOS|iPhone|Android|モバイル|ガチャ|事前登録|App Store|Google Play|ソシャゲ|基本プレイ無料|リリース|配信開始|周年/,
    ng: /Switch|スイッチ|PS5|PS4|プレイステーション|PlayStation|Xbox|Steam|PCゲーム|ゲーミングPC|Nintendo|任天堂の新型|携帯ゲーム機|グラボ|GPU/ },
  '動画': { re: /動画|YouTube|ユーチューブ|配信|Netflix|ネトフリ|Prime Video|アマプラ|Disney\+|TVer|ABEMA|Hulu|U-NEXT|映像|ストリーミング|VTuber|Vtuber|ライブ配信|ショート|TikTok|サブスク/, keep: /av\.watch/ },
};
// ジャンル内で優先する／後回しにする話題（ヒアリング結果）
const BOOST = {
  'ファッション': { up: /ジルサンダー|JIL SANDER|コレクション|ランウェイ|メゾン|ハイブランド|プラダ|シャネル|ディオール|ヴィトン|エルメス|グッチ|ロエベ|セリーヌ|ボッテガ|ミュウミュウ|サンローラン|バレンシアガ|クリエイティブ・ディレクター/, down: /ユニクロ|GU|しまむら|ワークマン/ },
  '音楽': { up: /Nissy|西島隆弘|AAA|ダンス|J-POP|BE:FIRST|Da-iCE|三浦大知|SKY-HI|EXILE|三代目|LDH|BMSG|JO1|INI|Travis Japan|Snow Man|SixTONES|ボーイズグループ|ダンスボーカル|振り付け/, down: /演歌|クラシック|吹奏楽|握手会/ },
  '女性タレント': { up: /出演|主演|起用|アンバサダー|CM|広告|ブランド|ドラマ|映画|舞台|ミューズ|イメージキャラクター|表紙/, down: /握手|卒業|生誕祭|総選挙/ },
  'エンタメ': { up: /Netflix|ネトフリ|配信|ドラマ|映画|主演|キャスト|バズ|話題|SNS|TikTok|YouTube|VTuber|YouTuber/ },
  'SNS': { up: /バズ|話題|TikTok|インスタ|Instagram|YouTuber|VTuber|トレンド|拡散/ },
  '動画': { up: /Netflix|ネトフリ|配信|ドラマ|映画|YouTube|YouTuber|VTuber|TikTok/ },
};
export const GENRES = Object.keys(FEEDS);

const PROXIES = [
  (u) => 'https://api.allorigins.win/raw?url=' + encodeURIComponent(u),
  (u) => 'https://api.codetabs.com/v1/proxy/?quest=' + encodeURIComponent(u),
  (u) => 'https://corsproxy.io/?url=' + encodeURIComponent(u),
];
async function tfetch(url, ms = 12000) {
  const ac = new AbortController(); const t = setTimeout(() => ac.abort(), ms);
  try { const r = await fetch(url, { signal: ac.signal }); if (!r.ok) throw new Error(r.status); return r; }
  finally { clearTimeout(t); }
}
const viaProxy = (u) => Promise.any(PROXIES.map((p) => tfetch(p(u), 10000).then((r) => r.text()).then((t) => { if (!t || t.length < 200) throw 0; return t; })));
const need = (p, f) => p.then((x) => { if (!f(x)) throw 0; return x; });

const text = (h) => { try { return (new DOMParser().parseFromString(String(h || ''), 'text/html').body.textContent || '').replace(/\s+/g, ' ').trim(); } catch { return ''; } };
const firstImg = (h) => (String(h || '').match(/<img[^>]+src=["']([^"']+)/i) || [])[1] || '';
function source(t) {
  t = String(t || '');
  if (/yahoo/i.test(t)) return 'Yahoo!ニュース';
  if (/gizmodo|ギズモード/i.test(t)) return 'ギズモード';
  if (/lifehacker|ライフハッカー/i.test(t)) return 'ライフハッカー';
  if (/東洋経済/.test(t)) return '東洋経済オンライン';
  if (/gigazine/i.test(t)) return 'GIGAZINE';
  if (/gaiax|ガイアックス|socialmedialab/i.test(t)) return 'ソーシャルメディアラボ';
  if (/markezine/i.test(t)) return 'MarkeZine';
  if (/av watch/i.test(t)) return 'AV Watch';
  if (/real ?sound|リアルサウンド/i.test(t)) return 'リアルサウンド';
  if (/google/i.test(t)) return 'Google';
  if (/bing/i.test(t)) return 'Bing';
  if (/wwd/i.test(t)) return 'WWDJAPAN';
  if (/fashion ?press|ファッションプレス/i.test(t)) return 'ファッションプレス';
  if (/natalie|ナタリー/i.test(t)) return '音楽ナタリー';
  if (/modelpress|モデルプレス/i.test(t)) return 'モデルプレス';
  return t.split(/[|｜:：\-–—]/)[0].trim().slice(0, 20) || 'ニュース';
}
function parseDate(s) { if (!s) return 0; let t = Date.parse(s); if (isNaN(t)) t = Date.parse(String(s).replace(' ', 'T') + 'Z'); return isNaN(t) ? 0 : t; }
// Google ニュースのリンクは転送ページなので、元記事の住所を探してから読む
const G_TITLE = load('gtitle', {});
async function resolveGoogle(u) {
  // 古い形式：住所がそのまま埋め込まれている
  try { const id = u.split('/articles/')[1].split('?')[0]; const raw = atob(id.replace(/-/g, '+').replace(/_/g, '/')); const m = raw.match(/https?:\/\/[\x21-\x7e]+/); if (m && !/google\.com/.test(m[0])) return m[0].replace(/[\x00-\x1f].*$/, ''); } catch {}
  // 新しい形式：同じ見出しを Bing ニュースで探す
  const t = G_TITLE[u]; if (!t) return '';
  try {
    const its = await getFeed(`https://www.bing.com/news/search?q=${encodeURIComponent(t.slice(0, 60))}&format=rss&setlang=ja&cc=JP`);
    const key = t.replace(/[\s「」『』、。・!！?？]/g, '').slice(0, 14);
    const hit = its.find((x) => x.link && x.title.replace(/[\s「」『』、。・!！?？]/g, '').includes(key)) || its[0];
    return hit ? hit.link : '';
  } catch { return ''; }
}
function norm(it, src) {
  const e = it.enclosure || {}, el = okUrl(e.link || e.url);
  const img = okUrl(it.thumbnail) || (el && /image|\.(jpe?g|png|webp)/i.test((e.type || '') + el) ? el : '') || okUrl(firstImg(it.content) || firstImg(it.description));
  let raw = String(it.link || '').trim();
  const wrapped = raw.match(/[?&]url=([^&]+)/);
  if (/bing\.com\/news\/apiclick/i.test(raw) && wrapped) raw = decodeURIComponent(wrapped[1]);
  raw = raw.replace(/^http:\/\//, 'https://');
  const link = okUrl(raw);
  const vid = (link.match(/[?&]v=([\w-]{11})/) || String(it.guid || '').match(/video:([\w-]{11})/) || [])[1] || '';
  let title = text(it.title);
  if (/google/i.test(src)) { const m = title.match(/^(.*)\s+-\s+([^-]{2,30})$/); if (m) { title = m[1]; src = m[2]; } }
  if (/news\.google\.com/.test(link)) G_TITLE[link] = title;
  if (/bing/i.test(src)) src = text(it.source || it.author || '') || 'ニュース';
  return { title, link, ts: parseDate(it.pubDate), desc: text(it.description || it.content).replace(/続きを読む.*$/, '').slice(0, 400), img, source: src, vid, author: text(it.author || '') };
}
function parseXml(x) {
  const d = new DOMParser().parseFromString(x, 'text/xml');
  const ft = d.querySelector('channel>title') || d.querySelector('feed>title');
  const src = source(ft ? ft.textContent : '');
  return [...d.querySelectorAll('item,entry')].slice(0, 15).map((e) => {
    const g = (s) => { const n = e.getElementsByTagName(s)[0]; return n ? n.textContent : ''; };
    const enc = e.getElementsByTagName('enclosure')[0];
    const mt = e.getElementsByTagName('media:thumbnail')[0] || e.getElementsByTagName('media:content')[0];
    const bimg = g('News:Image');
    const ln = e.getElementsByTagName('link')[0];
    const vid = g('yt:videoId');
    return norm({ title: g('title'), link: vid ? 'https://www.youtube.com/watch?v=' + vid : ln ? (ln.getAttribute('href') || ln.textContent) : '', pubDate: g('pubDate') || g('published') || g('updated'), description: g('description') || g('summary') || g('media:description'), content: g('content:encoded'), thumbnail: mt ? mt.getAttribute('url') : (bimg ? bimg.replace(/&amp;/g, '&') + (bimg.includes('?') ? '&w=400' : '') : ''), source: g('News:Source') || g('source'), enclosure: enc ? { link: enc.getAttribute('url'), type: enc.getAttribute('type') } : null, author: g('name') }, src);
  });
}
// RSS変換サービスと中継サービスを同時に試し、早い方を使う
function getFeed(url) {
  const a = tfetch('https://api.rss2json.com/v1/api.json?rss_url=' + encodeURIComponent(url), 8000).then((r) => r.json()).then((j) => {
    if (j.status !== 'ok' || !Array.isArray(j.items) || !j.items.length) throw 0;
    const src = source(j.feed && j.feed.title); return j.items.map((it) => norm(it, src));
  });
  const b = sleep(1200).then(() => viaProxy(url)).then((x) => { const v = parseXml(x); if (!v.length) throw 0; return v; });
  return Promise.any([a, b]);
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const feedCache = load('feeds', {});
// 絞り込み条件を変えたジャンルは、保存済みの一覧を一度だけ捨てる
if (load('feedsV', 0) < 4) { for (const g of ['ファッション', 'ゲーム', '総合', '経済', 'IT・テック', '音楽', '女性タレント', 'エンタメ', 'SNS', '動画']) delete feedCache[g]; save('feeds', feedCache); save('feedsV', 4); }
const inflightG = {};
export const isFresh = (g) => { const c = feedCache[g]; return !!(c && c.items.length && Date.now() - c.at < 10 * 60000); };
export const cachedGenre = (g) => (feedCache[g] && feedCache[g].items) || [];
export function getGenre(g, force) {
  if (!force && isFresh(g)) return Promise.resolve(feedCache[g].items);
  if (inflightG[g]) return inflightG[g];
  return (inflightG[g] = (async () => {
    const urls = FEEDS[g] || FEEDS['総合'], tp = TOPIC[g];
    const rs = await Promise.allSettled(urls.map(getFeed));
    const seen = new Set(), items = [];
    rs.forEach((r, k) => {
      if (r.status !== 'fulfilled') return;
      const keepAll = tp && tp.keep && tp.keep.test(urls[k]);
      for (const it of r.value) {
        if (!it.title || seen.has(it.title)) continue;
        const txt = it.title + ' ' + it.desc;
        if (NG_ALL.test(txt) || (tp && tp.ng && tp.ng.test(txt))) continue;
        if (tp && !keepAll && !tp.re.test(txt)) continue;
        seen.add(it.title); items.push(it);
      }
    });
    // 好みに合う話題を先頭に（新しさも考慮）
    const bo = BOOST[g], score = (it) => it.ts / 3600000 + (bo && bo.up.test(it.title + ' ' + it.desc) ? 24 : 0) - (bo && bo.down && bo.down.test(it.title + ' ' + it.desc) ? 24 : 0);
    items.sort((a, b) => score(b) - score(a));
    if (!items.length) { if (feedCache[g]) return feedCache[g].items; throw new Error('empty'); }
    feedCache[g] = { at: Date.now(), items: items.slice(0, 30) }; save('feeds', feedCache);
    return feedCache[g].items;
  })().finally(() => delete inflightG[g]));
}

/* ---------- 記事本文 ---------- */
const NG = /Copyright|無断転載|©|Cookie|cookie|ログイン|利用規約|プライバシー|ブックマーク|シェアする|この記事について|関連記事|コメントを書く|広告/;
// 記事内の画像（ロゴ・アイコン・広告などは除く）
const BADIMG = /logo|icon|avatar|sprite|banner|badge|emoji|pixel|1x1|spacer|blank|ads?[\/_.-]|doubleclick|\.gif|\.svg|profile|author|button/i;
const goodImgs = (a) => [...new Set(a.map(okUrl).filter((x) => x && !BADIMG.test(x)))].slice(0, 8);
async function jina(u) {
  const t = await (await tfetch('https://r.jina.ai/' + u, 25000)).text();
  const i = t.indexOf('Markdown Content:'); const body = i >= 0 ? t.slice(i + 17) : t;
  const lines = body.split('\n').map((l) => l.replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/^[#>*\-+\d.\s]+(?=\S)/, '').replace(/[*_`]/g, '').trim())
    .filter((l) => l.length >= 30 && !NG.test(l) && (l.match(/\|/g) || []).length < 2 && !/^https?:/.test(l));
  const links = [...body.matchAll(/\((https:\/\/news\.yahoo\.co\.jp\/articles\/[^)\s]+)\)/g)].map((m) => m[1]);
  const img = (t.match(/!\[[^\]]*\]\((https:\/\/[^)\s]+\.(?:jpe?g|png|webp)[^)\s]*)\)/i) || [])[1] || '';
  const imgs = goodImgs([...body.matchAll(/!\[[^\]]*\]\((https:\/\/[^)\s]+)\)/g)].map((m) => m[1]).filter((x) => /\.(jpe?g|png|webp)|image|img|photo|pic/i.test(x)));
  return { ps: [...new Set(lines)].slice(0, 12), links, img, imgs };
}
async function fromHtml(u) {
  const h = await viaProxy(u); const d = new DOMParser().parseFromString(h, 'text/html');
  const meta = (p) => { const m = d.querySelector(`meta[property="${p}"]`) || d.querySelector(`meta[name="${p}"]`); return m ? m.getAttribute('content') || '' : ''; };
  // 1) 構造化データの articleBody  2) 本文らしい要素の段落  3) ページ全体の段落
  let ld = '';
  for (const s of d.querySelectorAll('script[type="application/ld+json"]')) { try { const walk = (o) => { if (!o || ld) return; if (Array.isArray(o)) return o.forEach(walk); if (typeof o === 'object') { if (typeof o.articleBody === 'string' && o.articleBody.length > 40) ld = o.articleBody; else Object.values(o).forEach(walk); } }; walk(JSON.parse(s.textContent)); } catch {} }
  const clean = (t) => t.replace(/\s+/g, ' ').trim();
  const pick = (sel) => [...d.querySelectorAll(sel)].map((p) => clean(p.textContent)).filter((t) => t.length >= 24 && !NG.test(t));
  let ps = ld ? ld.split(/\n+|(?<=。)\s*(?=\S)/).map(clean).filter((t) => t.length >= 2) : [];
  if (ps.length < 2) ps = pick('[itemprop="articleBody"] p, .article-body p, .articleBody p, .article_body p, .entry-content p, .post-content p, .news-body p, .main-text p');
  if (ps.length < 2) ps = pick('article p, main p, p');
  // 段落タグを使わないサイト：本文の箱の文章を句点で区切る
  if (ps.length < 2) { const box = d.querySelector('[itemprop="articleBody"], .article-body, .articleBody, article'); if (box) ps = clean(box.textContent).split(/(?<=。)/).map(clean).filter((t) => t.length >= 24 && !NG.test(t)); }
  const links = [...d.querySelectorAll('a[href*="news.yahoo.co.jp/articles/"]')].map((a) => a.href);
  const root = d.querySelector('article') || d.querySelector('main') || d.body;
  const imgs = goodImgs([...root.querySelectorAll('img')].filter((im) => !(+im.getAttribute('width') && +im.getAttribute('width') < 200)).map((im) => { const s = im.getAttribute('data-src') || im.getAttribute('src') || ''; try { return new URL(s, u).href; } catch { return ''; } }));
  return { imgs, img: okUrl(meta('og:image')), desc: text(meta('og:description')), ps: [...new Set(ps)].slice(0, 12), links };
}
async function extract(u) {
  if (/news\.google\.com/.test(u)) { const real = await resolveGoogle(u); if (real) u = real; }
  const isPick = /news\.yahoo\.co\.jp\/pickup\//.test(u);
  const ok1 = (x) => (isPick ? (x.links && x.links.length) || x.ps.length >= 3 : x.ps.length >= 2);
  const first = await Promise.any([need(jina(u), ok1), need(fromHtml(u), ok1)]).catch(() => ({ ps: [], links: [] }));
  const r = { ps: first.ps || [], img: okUrl(first.img), desc: first.desc || '', imgs: first.imgs || [] };
  const l = first.links && first.links[0];
  if (isPick && l) {
    const a = await Promise.any([need(jina(l), (x) => x.ps.length >= 2), need(fromHtml(l), (x) => x.ps.length >= 2)]).catch(() => null);
    if (a && a.ps.length > r.ps.length) { r.desc = r.desc || r.ps[0] || ''; r.ps = a.ps; r.img = r.img || okUrl(a.img); r.imgs = (a.imgs || []).length ? a.imgs : r.imgs; }
  }
  return r;
}
const art = load('articles', {});
for (const k of Object.keys(art)) if (Date.now() - art[k].at > 86400000) delete art[k];
const inflightA = {};
export const cachedArticle = (u) => art[u];
// 本文が取れなかった記事の配信元（設定画面で確認できる）
export const failLog = () => load('artfail', []);
function logFail(u) { let h = ''; try { h = new URL(u).hostname.replace(/^www\./, ''); } catch {} const a = failLog().filter((x) => x.u !== u); a.unshift({ u, h, at: Date.now() }); save('artfail', a.slice(0, 15)); save('gtitle', Object.fromEntries(Object.entries(G_TITLE).slice(-200))); }
export function getArticle(u) {
  if (art[u]) return Promise.resolve(art[u]);
  if (inflightA[u]) return inflightA[u];
  return (inflightA[u] = extract(u).then((r) => {
    if (!r.ps.length) logFail(u);
    if (r.ps.length) { art[u] = { ...r, at: Date.now() }; const ks = Object.keys(art); if (ks.length > 60) for (const k of ks.slice(0, ks.length - 60)) delete art[k]; save('articles', art); }
    return r;
  }).finally(() => delete inflightA[u]));
}
// 先読み：同時2件まで、少し間隔をあけて
const pq = []; let running = 0;
export function prefetch(items, n = 5) {
  for (const it of (items || []).slice(0, n)) if (it.link && !art[it.link] && !pq.includes(it.link)) pq.push(it.link);
  pump();
}
function pump() {
  while (running < 2 && pq.length) {
    const u = pq.shift(); running++;
    getArticle(u).catch(() => {}).finally(() => { running--; setTimeout(pump, 500); });
  }
}

/* ---------- 動画（YouTubeチャンネルの新着） ---------- */
export let channels = load('channels', [{ id: 'UCGCZAYq5Xxojl_tSXcVJhiQ', name: 'ANNnewsCH' }]);
export const saveChannels = (c) => { channels = c; save('channels', c); vcache = { at: 0, items: [] }; };
let vcache = load('videos', { at: 0, items: [] });
export async function getVideos(force) {
  if (!force && Date.now() - vcache.at < 15 * 60000 && vcache.items.length) return vcache.items;
  const rs = await Promise.allSettled(channels.map((c) => getFeed('https://www.youtube.com/feeds/videos.xml?channel_id=' + c.id).then((v) => v.map((x) => ({ ...x, source: c.name })))));
  const items = rs.flatMap((r) => (r.status === 'fulfilled' ? r.value : [])).filter((v) => v.vid).sort((a, b) => b.ts - a.ts).slice(0, 40);
  if (!items.length && vcache.items.length) return vcache.items;
  vcache = { at: Date.now(), items }; save('videos', vcache); return items;
}
export async function resolveChannel(s) {
  s = s.trim(); let id = (s.match(/(UC[\w-]{22})/) || [])[1]; let name = '';
  const h = (s.match(/@([\w.\-]+)/) || [])[1];
  if (!id && h) {
    const html = await viaProxy('https://www.youtube.com/@' + h);
    id = (html.match(/"channelId":"(UC[\w-]{22})"/) || html.match(/channel\/(UC[\w-]{22})/) || [])[1];
    name = (html.match(/<meta property="og:title" content="([^"]+)"/) || [])[1] || '@' + h;
  }
  if (!id) throw new Error('notfound');
  if (!name) { try { const v = await getFeed('https://www.youtube.com/feeds/videos.xml?channel_id=' + id); name = (v[0] && v[0].author) || 'チャンネル'; } catch { name = 'チャンネル'; } }
  return { id, name: text(name) };
}

/* ---------- 好きなキーワードのニュース ---------- */
// 別名でも拾えるように（例：Nissy＝西島隆弘）
const ALIAS = { 'nissy': ['西島隆弘', 'Nissy'], '齋藤飛鳥': ['齋藤飛鳥', '斎藤飛鳥'], 'ジルサンダー': ['ジルサンダー', 'JIL SANDER', 'Jil Sander'], 'netflix': ['Netflix', 'ネットフリックス', 'ネトフリ'] };
const kwCache = load('kwnews', {});
const inflightK = {};
export function kwTerms(k) { return ALIAS[k.toLowerCase()] || ALIAS[k] || [k]; }
export function getKeyword(k, force) {
  const c = kwCache[k];
  if (!force && c && c.items.length && Date.now() - c.at < 20 * 60000) return Promise.resolve(c.items);
  if (inflightK[k]) return inflightK[k];
  return (inflightK[k] = (async () => {
    const terms = kwTerms(k), q = encodeURIComponent(terms.join(' OR '));
    const urls = [`https://www.bing.com/news/search?q=${q}&format=rss&setlang=ja&cc=JP`, `https://news.google.com/rss/search?q=${q}&hl=ja&gl=JP&ceid=JP:ja`];
    const rs = await Promise.allSettled(urls.map(getFeed));
    const re = new RegExp(terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'i');
    // 取得済みの一般ニュースからも拾う
    const local = Object.values(feedCache).flatMap((x) => x.items);
    const seen = new Set(), items = [];
    for (const it of [...rs.flatMap((r) => (r.status === 'fulfilled' ? r.value : [])), ...local]) {
      if (!it.title || seen.has(it.title) || !re.test(it.title + ' ' + it.desc) || NG_ALL.test(it.title)) continue;
      seen.add(it.title); items.push(it);
    }
    items.sort((a, b) => b.ts - a.ts);
    if (!items.length) { if (c) return c.items; return []; }
    kwCache[k] = { at: Date.now(), items: items.slice(0, 20) }; save('kwnews', kwCache);
    return kwCache[k].items;
  })().finally(() => delete inflightK[k]));
}
