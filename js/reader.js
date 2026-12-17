// 資料ビューア：ニュース一覧 → 記事、動画、SNS投稿。すべて画面内で完結
import { $, esc, okUrl, ago, cut, load, save, ICON, hash, settings } from './util.js';
import { getGenre, cachedGenre, isFresh, getArticle, cachedArticle, prefetch, getVideos, channels, saveChannels, resolveChannel } from './feeds.js';
import { openPanel, closePanel, panelOpen, toast } from './ui.js';
import { toggleLater, isSaved, markRead, bump } from './store.js';

const P = 'p-reader';
let rs = [], tok = 0;
const top = () => rs[rs.length - 1];
const body = () => $('readerBody');
function head(t, s, action) {
  $('readerTitle').textContent = t; $('readerSub').textContent = s || '';
  const b = $('readerAction'); b.textContent = action || ''; b.hidden = !action;
}
function push(v) {
  rs.push(v);
  if (!panelOpen(P)) openPanel(P, () => { rs = []; tok++; setTimeout(() => { if (!panelOpen(P)) body().innerHTML = ''; }, 450); });
  render();
}
function pop() { if (rs.length <= 1) return false; rs.pop(); tok++; render(); return true; }
function render(force) {
  const v = top(); if (!v) return;
  body().scrollTop = 0;
  ({ news: rNews, article: rArticle, videos: rVideos, video: rVideo, clips: rClips, clip: rClip })[v.k](v, force);
}
const loadingHtml = (msg) => `<div class="rpad"><p class="loading"><span class="spin"></span>${esc(msg)}</p><div class="skel"><i></i><i></i><i class="s"></i><i></i><i></i><i class="s"></i></div></div>`;
const bg = (u) => (u ? ` style="background-image:url('${esc(u).replace(/'/g, '%27')}')"` : '');

/* ---------- ニュース一覧 ---------- */
export const openNews = (title, genre) => push({ k: 'news', title, genre });
function newsList(v) {
  body().innerHTML = `<div class="rpad"><p class="rcap">${esc(v.genre)}・${v.items.length}件</p><ul class="group" style="margin:0">${v.items.map((n, i) => `<li><button class="cell story" data-i="${i}"><span><b>${esc(n.title)}</b>${n.desc ? `<span class="ex">${esc(n.desc)}</span>` : ''}<span class="src">${esc(n.source)}${n.ts ? '・' + ago(n.ts) : ''}</span></span>${n.img ? `<span class="thumb"${bg(n.img)}></span>` : ''}</button></li>`).join('')}</ul></div>`;
}
async function rNews(v, force) {
  head(v.title, '資料', '更新');
  const c = cachedGenre(v.genre);
  if (!force && !v.items && c.length) {
    v.items = c; newsList(v); prefetch(v.items);
    if (!isFresh(v.genre)) { const t = tok; getGenre(v.genre, true).then((it) => { v.items = it; if (t === tok && top() === v) newsList(v); }).catch(() => {}); }
    return;
  }
  if (!v.items || force) {
    body().innerHTML = loadingHtml('資料を読み込んでいます'); const t = ++tok;
    try { v.items = await getGenre(v.genre, force); }
    catch { if (t === tok) body().innerHTML = `<div class="retry">ニュースを取得できませんでした。<br>通信状況を確認して「更新」をお試しください。</div>`; return; }
    if (t !== tok) return;
  }
  newsList(v); prefetch(v.items);
}

/* ---------- 記事 ---------- */
export const openArticle = (item) => push({ k: 'article', item });
const PROJ = ['市場動向調査', '競合サービス調査', '販促施策検討', '広報素材リサーチ', '新規事業検討', 'SNS施策検討'];
const sentences = (t) => (t || '').split(/(?<=[。！？])/).map((s) => s.trim()).filter((s) => s.length > 8);
// 記事内の画像を「参考資料」として、ボタンで開閉できる形にまとめる
function figs(n, x, img) {
  const list = [...new Set([...((x && x.imgs) || []), img].filter(Boolean))];
  if (!list.length) return '';
  return `<h3>参考資料</h3><button class="figbtn" data-figs aria-expanded="false"><span>${ICON.clip}</span><b>画像資料（${list.length}点）</b><i>${ICON.chev}</i></button>
<div class="figs" hidden>${list.map((u, i) => `<figure><img loading="lazy" decoding="async" referrerpolicy="no-referrer" src="${esc(u)}" alt="" onerror="this.closest('figure').remove()"><figcaption>図${i + 1}　出典：${esc(n.source || '')}</figcaption></figure>`).join('')}</div>`;
}
function memoHtml(n, x, state) {
  const img = (x && x.img) || n.img, lead = (x && x.desc) || n.desc, ps = (x && x.ps) || [];
  const all = [lead && !ps.includes(lead) ? lead : '', ...ps].filter(Boolean);
  const points = (all.length > 1 ? all.map((t) => sentences(t)[0]).filter(Boolean) : sentences(all[0])).slice(0, 3).map((s) => cut(s, 90));
  const d = new Date(n.ts || Date.now());
  const no = 'R-' + String(hash(n.title) % 9000 + 1000);
  return `<div class="rpad"><article class="article mdoc"><p class="mk"><span>調査メモ</span><span>${no}</span></p><h2>${esc(n.title)}</h2>
<dl><dt>案件</dt><dd>${PROJ[hash(n.title) % PROJ.length]}</dd><dt>作成</dt><dd>${esc(settings.me || 'あなた')}</dd><dt>日付</dt><dd>${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}</dd><dt>出典</dt><dd>${esc(n.source || '—')}</dd></dl>
${points.length ? `<h3>要点</h3><ul>${points.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>` : ''}
${all.length ? `<h3>詳細</h3>${all.map((p) => `<p>${esc(p)}</p>`).join('')}` : ''}
${state === 'done' ? figs(n, x, img) : ''}
${state === 'loading' ? '<p class="loading"><span class="spin"></span>資料を読み込んでいます</p><div class="skel"><i></i><i></i><i class="s"></i></div>' : ''}${state === 'partial' ? '<div class="retry">この配信元は本文を取得できなかったため、概要のみ表示しています。<br><button class="btn sec" data-retry style="margin-top:12px">もう一度読み込む</button></div>' : ''}${state === 'fail' ? '<div class="retry">本文を読み込めませんでした。<br><button class="btn sec" data-retry style="margin-top:12px">もう一度読み込む</button></div>' : ''}${(state === 'done' || state === 'partial') && n.link ? `<p class="foot">参照元：${esc(n.source)}　<a href="${esc(n.link)}" target="_blank" rel="noopener">原文</a></p>` : ''}</article></div>`;
}
function articleHtml(n, x, state) {
  if (settings.memoView !== false) return memoHtml(n, x, state);
  const img = settings.hideImg ? '' : (x && x.img) || n.img;
  const lead = (x && x.desc) || n.desc;
  const ps = (x && x.ps) || [];
  return `<div class="rpad"><article class="article">${img ? `<div class="img"${bg(img)}></div>` : ''}<p class="kick">${esc(n.source)}${n.ts ? '・' + ago(n.ts) : ''}</p><h2>${esc(n.title)}</h2>${lead && !ps.includes(lead) ? `<p class="lead">${esc(lead)}</p>` : ''}${ps.map((p) => `<p>${esc(p)}</p>`).join('')}${state === 'loading' ? '<p class="loading"><span class="spin"></span>本文を読み込んでいます</p><div class="skel"><i></i><i></i><i class="s"></i></div>' : ''}${state === 'partial' ? '<div class="retry">この配信元は本文を取得できなかったため、概要のみ表示しています。<br><button class="btn sec" data-retry style="margin-top:12px">もう一度読み込む</button></div>' : ''}${state === 'fail' ? '<div class="retry">本文を読み込めませんでした。<br><button class="btn sec" data-retry style="margin-top:12px">もう一度読み込む</button></div>' : ''}${(state === 'done' || state === 'partial') && n.link ? `<p class="foot">出典：${esc(n.source)}　<a href="${esc(n.link)}" target="_blank" rel="noopener">元の記事</a></p>` : ''}</article></div>`;
}
async function rArticle(v) {
  const n = v.item; head(settings.memoView !== false ? '調査メモ' : n.source || '記事', n.ts ? ago(n.ts) : '', isSaved(n.link, n.title) ? '保存済み' : 'あとで読む');
  if (!v.counted) { v.counted = true; bump('read'); markRead(n); }
  const c = n.link && cachedArticle(n.link);
  if (c) { body().innerHTML = articleHtml(n, c, 'done'); return; }
  body().innerHTML = articleHtml(n, null, n.link ? 'loading' : 'done');
  if (!n.link) return;
  const t = ++tok; let x = { ps: [] };
  try { x = await getArticle(n.link); } catch {}
  if (t !== tok) return;
  body().innerHTML = articleHtml(n, x, x.ps.length ? 'done' : (x.desc || n.desc) ? 'partial' : 'fail');
}

/* ---------- 動画 ---------- */
export const openVideos = (title) => push({ k: 'videos', title });
const ytFrame = (id) => `<div class="player"><iframe src="https://www.youtube-nocookie.com/embed/${esc(id)}?playsinline=1&rel=0&modestbranding=1" title="動画" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe></div>`;
async function rVideos(v, force) {
  head(v.title, '動画', v.manage ? '完了' : 'チャンネル');
  if (v.manage) { manageHtml(); return; }
  if (!v.items || force) { body().innerHTML = loadingHtml('動画を読み込んでいます'); const t = ++tok; try { v.items = await getVideos(force); } catch { v.items = []; } if (t !== tok) return; }
  body().innerHTML = v.items.length
    ? `<div class="rpad"><p class="rcap">${channels.length}チャンネルの新着</p><div class="videos">${v.items.map((n, i) => `<button class="vcard" data-i="${i}"><span class="vt" style="background-image:url('https://i.ytimg.com/vi/${esc(n.vid)}/mqdefault.jpg')"><i>${ICON.play}</i></span><b>${esc(n.title)}</b><small>${esc(n.source)}${n.ts ? '・' + ago(n.ts) : ''}</small></button>`).join('')}</div></div>`
    : `<div class="retry">動画を取得できませんでした。<br>右上の「チャンネル」から登録を確認してください。</div>`;
}
function manageHtml() {
  body().innerHTML = `<div class="rpad"><p class="ghead" style="margin:4px 16px 6px">登録チャンネル</p><ul class="group" style="margin:0 0 18px">${channels.map((c, i) => `<li><div class="cell chrow"><span>${esc(c.name)}</span><button class="del" data-del="${i}">削除</button></div></li>`).join('') || '<li class="empty">登録がありません</li>'}</ul>
  <p class="ghead" style="margin:0 16px 6px">チャンネルを追加</p><form class="field" id="chForm"><input id="chIn" placeholder="URL・@ハンドル・チャンネルID" autocapitalize="off" autocorrect="off" aria-label="チャンネル"><button class="btn pri">追加</button></form></div>`;
}
function rVideo(v) { const n = v.item; head(n.source || '動画', n.ts ? ago(n.ts) : ''); body().innerHTML = `<div class="rpad">${ytFrame(n.vid)}<article class="article"><h2>${esc(n.title)}</h2>${n.desc ? `<p>${esc(cut(n.desc, 300))}</p>` : ''}</article></div>`; }

/* ---------- SNS投稿 ---------- */
let clips = load('clips', []);
const KIND = { x: 'X', ig: 'Instagram', tt: 'TikTok', yt: 'YouTube', web: 'Web' };
const kindOf = (u) => (/(twitter|x)\.com\/[^/]+\/status\/\d+/.test(u) ? 'x' : /instagram\.com\/(p|reel|tv)\//.test(u) ? 'ig' : /tiktok\.com\/.+\/video\/\d+/.test(u) ? 'tt' : /youtu\.?be/.test(u) ? 'yt' : 'web');
const ytId = (u) => (String(u).match(/(?:v=|youtu\.be\/|shorts\/|embed\/)([\w-]{11})/) || [])[1] || '';
export const openClips = (title) => push({ k: 'clips', title });
function rClips(v) {
  head(v.title, 'SNS投稿', '');
  body().innerHTML = `<div class="rpad"><form class="field" id="clipForm"><input id="clipIn" placeholder="投稿のURLを貼り付け" autocapitalize="off" autocorrect="off" aria-label="投稿のURL"><button class="btn pri">保存</button></form>
  ${clips.length ? `<ul class="group" style="margin:0">${clips.map((c, i) => `<li><div class="cell clip"><span class="av m t${['x', 'ig', 'tt', 'yt', 'web'].indexOf(c.t) + 1}">${esc(KIND[c.t].slice(0, 1))}</span><button data-open="${i}" style="text-align:start;min-height:44px"><b>${esc(KIND[c.t])}の投稿</b><small>${esc(c.u.replace(/^https:\/\/(www\.)?/, ''))}</small></button><button class="del" data-rm="${i}">削除</button></div></li>`).join('')}</ul>`
    : `<p class="empty">X・Instagram・TikTok・YouTubeの投稿URLを保存すると、ここで表示できます。<br>アプリの「リンクをコピー」で取ったURLを貼り付けてください。</p>`}</div>`;
}
const scripts = {};
const loadScript = (src) => scripts[src] || (scripts[src] = new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.async = true; s.onload = res; s.onerror = () => { delete scripts[src]; rej(); }; document.body.appendChild(s); }));
function rClip(v) {
  const c = v.c; head(KIND[c.t] + 'の投稿', '');
  body().innerHTML = '<div class="rpad"><div class="embed" id="embed"></div></div>';
  const el = $('embed'), u = c.u;
  const fail = () => { el.innerHTML = `<div class="retry">この投稿は画面内に表示できませんでした。<br><a href="${esc(u)}" target="_blank" rel="noopener">元の投稿を開く</a></div>`; };
  if (c.t === 'x') { el.innerHTML = `<blockquote class="twitter-tweet" data-dnt="true"><a href="${esc(u.replace('//x.com', '//twitter.com'))}"></a></blockquote><p class="loading"><span class="spin"></span>読み込んでいます</p>`; loadScript('https://platform.twitter.com/widgets.js').then(() => window.twttr?.widgets?.load(el).then(() => el.querySelector('.loading')?.remove())).catch(fail); }
  else if (c.t === 'ig') { el.innerHTML = `<blockquote class="instagram-media" data-instgrm-permalink="${esc(u)}" data-instgrm-version="14" style="background:#fff;border:0;border-radius:14px;margin:0;width:100%;min-width:0"></blockquote>`; loadScript('https://www.instagram.com/embed.js').then(() => window.instgrm?.Embeds.process()).catch(fail); }
  else if (c.t === 'tt') { const id = (u.match(/video\/(\d+)/) || [])[1] || ''; el.innerHTML = `<blockquote class="tiktok-embed" cite="${esc(u)}" data-video-id="${esc(id)}" style="margin:0;max-width:100%"><section></section></blockquote>`; delete scripts['https://www.tiktok.com/embed.js']; loadScript('https://www.tiktok.com/embed.js').catch(fail); }
  else if (c.t === 'yt' && ytId(u)) el.innerHTML = ytFrame(ytId(u));
  else fail();
}

/* ---------- 操作 ---------- */
export function initReader() {
  $(P)._back = pop;
  $('readerAction').addEventListener('click', () => {
    const v = top(); if (!v) return;
    if (v.k === 'news') render(true);
    else if (v.k === 'article') { const on = toggleLater(v.item); $('readerAction').textContent = on ? '保存済み' : 'あとで読む'; toast(on ? 'あとで読むに保存しました（タスク画面）' : '保存を取り消しました'); }
    else if (v.k === 'videos') { v.manage = !v.manage; if (!v.manage) v.items = null; render(); }
  });
  body().addEventListener('click', (e) => {
    const b = e.target.closest('[data-figs]'); if (!b) return;
    const box = b.nextElementSibling, open = box.hidden;
    box.hidden = !open; b.setAttribute('aria-expanded', String(open));
    if (open) setTimeout(() => b.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  });
  body().addEventListener('click', async (e) => {
    const v = top(); if (!v) return;
    if (e.target.closest('[data-retry]')) { render(); return; }
    const it = e.target.closest('[data-i]');
    if (it && v.items) { const n = v.items[+it.dataset.i]; push(v.k === 'videos' ? { k: 'video', item: n } : { k: 'article', item: n }); return; }
    const o = e.target.closest('[data-open]'); if (o) { push({ k: 'clip', c: clips[+o.dataset.open] }); return; }
    const rm = e.target.closest('[data-rm]'); if (rm) { clips.splice(+rm.dataset.rm, 1); save('clips', clips); render(); return; }
    const del = e.target.closest('[data-del]'); if (del) { const c = channels.slice(); c.splice(+del.dataset.del, 1); saveChannels(c); render(); }
  });
  body().addEventListener('submit', async (e) => {
    e.preventDefault();
    if (e.target.id === 'clipForm') {
      const u = okUrl($('clipIn').value.trim()); if (!u) { toast('https:// から始まるURLを入力してください'); return; }
      clips.unshift({ u, t: kindOf(u), at: Date.now() }); save('clips', clips); render(); toast('保存しました');
    }
    if (e.target.id === 'chForm') {
      const s = $('chIn').value; if (!s.trim()) return;
      const btn = e.target.querySelector('button'); btn.disabled = true; btn.textContent = '確認中';
      try { const c = await resolveChannel(s); if (!channels.some((x) => x.id === c.id)) saveChannels([...channels, c]); toast(`${c.name} を追加しました`); render(); }
      catch { toast('チャンネルが見つかりませんでした'); btn.disabled = false; btn.textContent = '追加'; }
    }
  });
}
export const closeReader = () => closePanel(P, true);
