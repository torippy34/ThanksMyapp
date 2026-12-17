// チャット：グループと個人。メンバーが自動で会話を進める
import { $, esc, load, save, pick, shuffle, sleep, cut, hm, dayKey, dayLabel, when, greet, settings, ICON } from './util.js';
import { CAST, GROUPS, CONVS, conv, person, avatar } from './people.js';
import { getGenre, prefetch } from './feeds.js';
import { openPanel, closePanel, panelOpen, banner, setBadge, toast } from './ui.js';
import { openArticle } from './reader.js';
import { addEvent, at as atTime, nextWeekday, nextWorkday, dayWord, focusEvent, evLabel } from './calendar.js';

/* ---------- 状態 ---------- */
let state = load('chat', {});
const S = (id) => state[id] || (state[id] = { msgs: [], u: 0, at: false });
const persist = () => save('chat', state);
let queue = load('queue', []);
let lastRound = load('lastRound', 0);
let busy = false, revealing = false, current = null, typing = null, filter = 'all';

/* ---------- 文面（型） ---------- */
const q = (it) => `「${cut(it.title, 26)}」`;
const me = () => settings.me;
const at = (id) => `@${person(id).s}さん`;
const atMe = () => `@${me()}さん`;
const TIMES = ['10:00', '11:00', '13:30', '14:00', '15:00', '16:30'];
const DAYS = ['月曜', '火曜', '水曜', '木曜', '金曜'];

// 担当ジャンルごとの共有文
const NEWS_SHARE = {
  '総合': [
    (a, b) => `${greet()}。気になったニュースを共有します。特に${q(a)}は、うちの${pick(['提案', '企画', '営業活動'])}にも関わりそうです。`,
    (a, b) => `${greet()}。${q(a)}が${a.source}で取り上げられていました。関連記事もまとめて置いておきます。`,
    (a, b) => `業界の動きを共有します。${q(a)}と${q(b)}の2本は目を通しておくと良さそうです。お手すきの際にご確認ください。`,
  ],
  'SNS': [
    (a) => `${greet()}。SNSで話題になっている件を共有します。${q(a)}は、うちのアカウント運用にも参考になりそうです。`,
    (a) => `今日のSNSトピックです。${q(a)}、投稿の切り口に使えそうなのでチェックしておいてください。`,
    (a, b) => `SNSまわりの動きをまとめました。${q(a)}と${q(b)}は、反応の出方も含めて見ておきたいです。`,
  ],
  '動画': [
    (a) => `${greet()}。動画まわりのニュースです。${q(a)}は、今後の動画施策を考えるうえで押さえておきたいですね。`,
    (a) => `動画配信の動きを共有します。${q(a)}あたりは、視聴の傾向にも影響しそうです。`,
    (a) => `動画広告の企画の参考に。${q(a)}、尺や見せ方のヒントになりそうです。`,
  ],
  'エンタメ': [
    (a) => `${greet()}。エンタメで話題のものを共有します。${q(a)}は、キャンペーンのタイアップ候補としても気になります。`,
    (a) => `エンタメの最新トピックです。${q(a)}、若い層への訴求のヒントになりそうです。`,
    (a, b) => `今週のエンタメ動向です。${q(a)}と${q(b)}は、話題性が高そうなので要チェックです。`,
  ],
  '経済': [
    (a) => `${greet()}。経済ニュースの共有です。${q(a)}は、来期の予算策定にも影響しそうなので注視しています。`,
    (a) => `市況の動きを共有します。${q(a)}、コスト面への影響を経理でも確認しておきます。`,
    (a, b) => `経理部から経済トピックの共有です。${q(a)}と${q(b)}は、取引条件の見直しにも関わるかもしれません。`,
  ],
  'コスメ': [
    (a) => `${greet()}。コスメの新作情報です。${q(a)}、見せ方がSNS映えしていて参考になります。`,
    (a) => `美容まわりの話題を共有します。${q(a)}は、20〜30代向けの施策のヒントになりそうです。`,
    (a, b) => `今週のコスメ・美容トピックです。${q(a)}と${q(b)}は、店頭でも話題になりそうです。`,
  ],
  'ファッション': [
    (a) => `${greet()}。ファッション業界の動きです。${q(a)}、来シーズンのトレンドとして押さえておきたいです。`,
    (a) => `アパレル関連のニュースを共有します。${q(a)}は、コラボ企画の参考になりそうです。`,
    (a, b) => `ファッションの最新トピックです。${q(a)}と${q(b)}は、撮影のスタイリングにも活かせそうです。`,
  ],
  '音楽': [
    (a) => `${greet()}。音楽系のニュースです。${q(a)}、CMソングやタイアップの候補としても気になります。`,
    (a) => `今週の音楽トピックです。${q(a)}は、イベントのBGM選びの参考にもなりそうです。`,
    (a, b) => `音楽まわりの動きを共有します。${q(a)}と${q(b)}は、若い層の反応も大きそうです。`,
  ],
  '女性タレント': [
    (a) => `${greet()}。広報から、注目の女性タレントのニュースです。${q(a)}、雰囲気がとても素敵で、CM起用の候補としてもチェックしておきたいです。`,
    (a) => `話題の女優・モデルの最新情報を共有します。${q(a)}、すごく可愛くて、ブランドイメージにも合いそうです。`,
    (a, b) => `今週の注目タレントです。${q(a)}と${q(b)}、どちらも今の勢いがすごいので、起用候補リストに入れておきますね。`,
  ],
  'IT・テック': [
    (a) => `${greet()}。IT系のニュースです。${q(a)}は、社内システムにも関係しそうなので要チェックです。`,
    (a) => `技術動向の共有です。${q(a)}、セキュリティ面も含めて見ておきます。`,
  ],
};
const shareText = (p, a, b) => pick(NEWS_SHARE[p.beat] || NEWS_SHARE['総合'])(a, b || a);
const NEWS_REACT = {
  '営業部': [(p, i) => `${at(p)} ありがとうございます。${q(i)}、来週の商談でも話題に出そうなので資料に一言入れておきます。`, (p, i) => `これは取引先も気にしていそうですね。先方の反応も聞いてみます。`, (p, i) => `${at(p)} 助かります。提案の切り口に使えそうなので、少し深掘りしてみます。`],
  '広報部': [(p, i) => `${at(p)} ありがとうございます！${q(i)}、広報のSNSでも紹介できそうです。`, (p, i) => `素敵ですね。プレスリリースの切り口にも使えそうなので、メモしておきます。`, (p, i) => `${at(p)} 共有ありがとうございます。メディアの反応も追っておきますね。`, (p, i) => `SNSでも反応が出始めていますね。引き続きウォッチしておきます。`, (p, i) => `${q(i)}の件、弊社として言及が必要か、広報内で確認しておきます。`, (p, i) => `${at(p)} ありがとうございます。関連投稿の反応を後でまとめて共有しますね。`],
  '情報システム部': [(p, i) => `技術的な背景を少し調べてみます。要点がまとまったら共有しますね。`, (p, i) => `社内システムへの影響は今のところなさそうです。念のため引き続き見ておきます。`, (p, i) => `${at(p)} 関連資料を共有フォルダに置いておきました。`],
  'マーケティング部': [(p, i) => `${at(p)} ありがとうございます。${q(i)}、次のキャンペーン案の参考にさせてください。`, (p, i) => `これはターゲット層にも刺さりそうですね。施策に落とし込めるか考えてみます。`, (p, i) => `${at(p)} 共有ありがとうございます。競合の反応も見ておきます。`],
  '経理部': [(p, i) => `${at(p)} ありがとうございます。予算への影響がないか、念のため試算しておきます。`, (p, i) => `${q(i)}、コスト面で気になる点があれば経理からも共有しますね。`, (p, i) => `${at(p)} 共有ありがとうございます。数字の裏付けも確認しておきます。`],
  '企画部': [(p, i) => `${at(p)} ありがとうございます。次の企画会議のテーマになりそうですね。`, (p, i) => `私の方でも関連情報を集めておきます。`, (p, i) => `${q(i)}、数字面も含めて整理してみます。`],
  '部長': [(p, i) => `ありがとう。各自、担当領域への影響を見ておいてください。`, (p, i) => `${q(i)}の件は、次回の定例で5分ほど取り上げましょう。`, (p, i) => `${at(p)} まとめありがとう。引き続きよろしく。`, (p, i) => `了解。気になる点があれば早めに共有を。`],
};
const NEWS_ASK = [
  (i) => `${atMe()}、${q(i)}について所感をいただけますか？`,
  (i) => `${atMe()}、こちら後ほどご確認いただけると助かります。明日の打ち合わせで少し触れたいので。`,
  (i) => `${atMe()}、担当として気になる点があれば教えてください。`,
  (i) => `${atMe()}、念のため共有です。必要なら資料にまとめます。`,
];
const PJ_SHARE = [
  (g) => `${greet()}。${g.pj}の進捗です。${pick(g.work)}は予定どおり${pick([40, 50, 60, 70, 80])}%まで来ています。`,
  (g) => `${pick(g.docs)}を更新して、共有フォルダに入れました。お手すきの際にご確認お願いします。`,
  (g) => `${pick(g.work)}の件、先方から追加の要望が来ています。詳細は後ほどメールで送ります。`,
  (g) => `${pick(g.work)}、たたき台を作りました。方向性だけでも見ていただけると助かります。`,
  (g) => { const w = shuffle(g.work); return `明日の打ち合わせの議題は、${w[0]}と${w[1] || w[0]}で進めようと思います。追加があれば教えてください。`; },
];
const PLACES = ['会議室A（5F）', '会議室B（5F）', '会議室C（7F）', 'オンライン（Teams）'];
// 打ち合わせの提案（カレンダーに入る）
function pjMeeting(g, sharer) {
  const day = pick(DAYS), time = pick(TIMES), d = nextWeekday(day), start = atTime(d, time);
  return { text: `来週の${g.pj}の打ち合わせ、${day}の${time}からでいかがでしょうか？会議室は押さえておきます。`,
    ev: { id: `chat-${g.id}-${start}`, title: `${g.pj} 打ち合わせ`, start, end: start + 3600000, place: pick(PLACES), org: sharer.n, members: [...g.members.map((id) => person(id).n), me()], src: 'chat', conv: g.id, tone: g.t } };
}
const PJ_REPLY = [(p) => `${at(p)} ありがとうございます。確認して本日中にコメントします。`, () => `承知しました。その日程で調整します。`, () => `共有ありがとうございます。こちらの担当分も今週中に反映します。`, (p) => `${at(p)} 了解です。不明点があれば相談させてください。`, () => `見ました！方向性はこれで良さそうです。`, () => `細かい点は、明日の打ち合わせで話しましょう。`];
const PJ_BOSS = [() => `了解です。スケジュール感は問題ないので、このまま進めてください。`, () => `ありがとう。次回の打ち合わせで確認しましょう。`, () => `承知しました。懸念点があれば早めに共有してください。`, () => `いいですね。先方への説明は私からもフォローします。`];
const PJ_ASK = [(g) => `${atMe()}、${pick(g.docs)}についてご意見いただけますか？`, (g) => `${atMe()}、${pick(g.work)}の件、明日までに確認いただけると助かります。`, () => `${atMe()}、念のため共有です。お時間あるときにご確認ください。`, () => `${atMe()}、打ち合わせの日程、ご都合いかがでしょう？`];
const TOPIC_WORD = { 'SNS': 'SNS', '動画': '動画', 'エンタメ': 'エンタメ', '経済': '経済', 'IT・テック': 'IT', 'コスメ': 'コスメ', 'ファッション': 'ファッション', '音楽': '音楽', '女性タレント': '注目タレント' };
const DM_OPEN = [
  (it, p) => { if (!p) return null; const d = nextWorkday(), time = pick(['10:00', '11:00', '14:00', '15:30', '16:00']), start = atTime(d, time), [h, m] = time.split(':');
    return [`${greet()}。少しよろしいでしょうか。`, `${dayWord(d)}の打ち合わせ、${+h}時${m === '00' ? '' : '半'}からで問題ないでしょうか？`, { ev: { id: `chat-d-${p.id}-${start}`, title: `${p.s}さんと打ち合わせ`, start, end: start + 1800000, place: pick(PLACES), org: p.n, members: [p.n, me()], src: 'chat', conv: 'd-' + p.id, tone: p.t } }]; },
  () => [`先ほどの資料、ありがとうございました！`, `1点だけ確認させてください。後ほど5分ほどお時間いただけますか？`],
  (it, p) => it && [`${greet()}。${p && TOPIC_WORD[p.beat] ? TOPIC_WORD[p.beat] + 'まわりで' : ''}気になる記事があったので共有です。${me()}さんの担当にも関係しそうです。`, { card: it }],
  (it) => it && [`業界動向共有で出ていた${q(it)}の件、${me()}さんはどう思われますか？`, { card: it }],
  () => [`${greet()}。${pick(['来週の報告会', '先方との打ち合わせ', '月次レポート'])}の件で、少し相談させてください。`, `今日中に15分ほどお時間いただけますか？`],
  () => [`共有フォルダの${pick(['議事録', '見積書', '提案資料'])}、最新版に差し替えておきました。`],
  () => [`今日の午後、会議室Bを押さえておきました。資料は印刷して持っていきますね。`],
  () => [`${greet()}。来週の${pick(['出張', '展示会', '研修'])}の件、日程が決まったので共有します。`, `詳細は後ほどメールで送りますね。`],
  () => [`さっきの会議、お疲れさまでした！`, `議事録をまとめて、共有フォルダに入れておきました。`],
  () => [`${greet()}。例の資料、今日中に一度見ていただけると助かります。`],
  () => [`来月の社内勉強会、${me()}さんもぜひ参加しませんか？テーマは${pick(['生成AIの業務活用', 'SNS運用のコツ', 'データ分析の基礎'])}です。`],
];
const DM_BOSS = [() => [`お疲れさま。来週の報告会の件で少し相談したいです。どこかで15分ください。`], () => [`先日の資料、よくまとまっていました。この調子でお願いします。`], () => [`明日の部内会議、議題に1つ追加してもらえますか。詳細はメールで送ります。`]];
const DM_ACK = ['ありがとうございます！承知しました。', '了解です。こちらでも確認してみますね。', 'はい、大丈夫です。よろしくお願いします。', '承知しました。また何かあればご連絡します。', 'ありがとうございます、助かります！'];
const SEND_AUTO = { news: ['最新の動向、共有お願いできますか？', '直近で押さえておくべきニュースはありますか？'], g: ['進捗いかがでしょうか？', '資料確認しました。問題なさそうです。', '次回の打ち合わせの議題、何かありますか？'], d: ['お疲れさまです。少しよろしいでしょうか。', '先ほどの件、ありがとうございました。', '資料確認しました。問題なさそうです。'] };

/* ---------- 会話の組み立て ---------- */
const members = (g) => g.members.map(person);
const bossLast = (a) => { const i = a.findIndex((c) => c.boss); if (i >= 0 && i < a.length - 1) a.push(a.splice(i, 1)[0]); return a; };
const msg = (pid, text, items) => ({ r: 'bot', f: pid, text, ...(items ? { items } : {}) });
// 担当ジャンルの記事が取れないときに代わりに使うジャンル
const FALLBACK = { 'SNS': 'IT・テック', '動画': 'エンタメ', 'コスメ': 'エンタメ', 'ファッション': 'エンタメ', '音楽': 'エンタメ', '女性タレント': 'エンタメ', 'エンタメ': '総合', '経済': '総合', 'IT・テック': '総合' };
async function newsFor(genre, n = 5) {
  let items = []; try { items = await getGenre(genre); } catch {}
  if (items.length < n && FALLBACK[genre]) { try { items = [...items, ...(await getGenre(FALLBACK[genre]))]; } catch {} }
  const seen = new Set(Object.values(state).flatMap((s) => s.msgs.flatMap((m) => (m.items || []).map((x) => x.title))));
  let pool = items.filter((x) => !seen.has(x.title)); if (pool.length < n) pool = items;
  return shuffle(pool.slice(0, 14)).slice(0, n);
}
async function groupNews(g, sharer, userTxt) {
  const its = await newsFor(sharer.beat); if (!its.length) return groupPj(g, sharer, userTxt);
  prefetch(its);
  const lead = userTxt ? `${atMe()} 承知しました。` : '';
  const out = [msg(sharer.id, lead + shareText(sharer, its[0], its[1]), its)];
  const others = bossLast(shuffle(members(g).filter((c) => c !== sharer)).slice(0, 1 + Math.floor(Math.random() * Math.min(3, g.members.length - 1))));
  const askAt = Math.floor(Math.random() * others.length); let prev = sharer;
  others.forEach((c, i) => { const it = its[(i + 1) % its.length]; out.push(msg(c.id, i === askAt && !c.boss ? pick(NEWS_ASK)(it) : pick(NEWS_REACT[c.role])(prev.id, it))); prev = c; });
  return out;
}
function groupPj(g, sharer, userTxt) {
  const mt = Math.random() < 0.35 ? pjMeeting(g, sharer) : null;
  const first = msg(sharer.id, (userTxt ? `${atMe()} ありがとうございます。` : '') + (mt ? mt.text : pick(PJ_SHARE)(g)));
  if (mt) first.ev = mt.ev;
  const out = [first];
  const others = bossLast(shuffle(members(g).filter((c) => c !== sharer)).slice(0, 1 + Math.floor(Math.random() * 2)));
  const askAt = Math.random() < 0.6 ? Math.floor(Math.random() * others.length) : -1; let prev = sharer;
  others.forEach((c, i) => { out.push(msg(c.id, i === askAt && !c.boss ? pick(PJ_ASK)(g) : c.boss ? pick(PJ_BOSS)() : pick(PJ_REPLY)(prev.id))); prev = c; });
  return out;
}
function dmLines(p, it, fixed) {
  let lines = fixed ? fixed(it, p) : null; const bank = p.boss ? DM_BOSS : DM_OPEN;
  for (let k = 0; k < 10 && !lines; k++) lines = pick(bank)(it, p);
  const out = [];
  for (const l of lines) { if (typeof l === 'string') out.push(msg(p.id, l)); else if (out.length && l.card) out[out.length - 1].items = [l.card]; else if (out.length && l.ev) out[out.length - 1].ev = l.ev; }
  return out;
}
async function dmRound(p, userTxt, auto) {
  if (userTxt) {
    const out = [msg(p.id, pick(DM_ACK))];
    if (!p.boss && (auto || Math.random() < 0.6)) { const its = await newsFor(p.beat, 2); if (its[0]) { prefetch(its); out.push(msg(p.id, pick(['ちなみに、こちらの記事はご覧になりましたか？', `あと、${TOPIC_WORD[p.beat] || '最近'}の話題で気になったものを共有しますね。`, 'ついでに、これも面白かったので置いておきます。']), its)); } }
    return out;
  }
  // 担当のある人は、個人チャットでも7割は担当ジャンルの記事を送ってくる
  if (!p.boss && Math.random() < 0.7) {
    const its = await newsFor(p.beat, 1 + Math.floor(Math.random() * 2));
    if (its[0]) { prefetch(its); return [msg(p.id, shareText(p, its[0], its[1]) + pick(['', ` ${me()}さんの意見も聞きたいです。`, ' お時間あるときにどうぞ。']), its)]; }
  }
  const its = await newsFor(p.beat, 1); if (its[0]) prefetch(its);
  return dmLines(p, its[0]);
}

/* ---------- 進行 ---------- */
async function round(id, userTxt, auto) {
  if (busy || queue.length) return;
  busy = true; lastRound = Date.now(); save('lastRound', lastRound);
  const c = conv(id); let ms = [];
  const sharer = c.type === 'd' ? person(c.pid) : pick(members(c).filter((x) => !x.boss));
  if (userTxt) { typing = { id, f: sharer.id }; refresh(id); }
  try {
    if (c.type === 'd') ms = await dmRound(sharer, userTxt, auto);
    else ms = (c.id === 'g-news' || Math.random() < (userTxt ? 0.7 : 0.45)) ? await groupNews(c, sharer, userTxt) : groupPj(c, sharer, userTxt);
  } catch { ms = []; }
  if (!ms.length && userTxt) ms = [msg(sharer.id, `${atMe()} 承知しました。確認して後ほどご連絡します。`)];
  queue = ms.map((m) => ({ id, m })); save('queue', queue); busy = false; reveal();
}
async function reveal() {
  if (revealing) return; revealing = true;
  while (queue.length) {
    const { id, m } = queue[0];
    typing = { id, f: m.f }; refresh(id);
    await sleep(Math.min(4200, 1100 + m.text.length * 26));
    queue.shift(); save('queue', queue);
    m.ts = Date.now(); typing = null;
    const s = S(id); s.msgs.push(m); s.msgs = s.msgs.slice(-80);
    if (m.ev) addEvent(m.ev);
    // 自分の直前の発言に既読を付ける
    for (let i = s.msgs.length - 2; i >= 0 && s.msgs[i].r === 'me'; i--) s.msgs[i].seen = conv(id).type === 'd' ? 1 : Math.max(1, conv(id).members.length - Math.floor(Math.random() * 2));
    const toMe = m.text.includes('@' + me());
    if (current !== id) {
      s.u++; if (toMe) s.at = true;
      const c = conv(id), p = person(m.f);
      if (c.type === 'd' || toMe) banner(avatar({ pid: p.id }, 'l'), c.type === 'd' ? p.n : `${c.n}・${p.s}`, m.text.replace(/\s+/g, ' '), () => openConv(id));
    }
    persist(); refresh(id);
    await sleep(500 + Math.random() * 900);
  }
  revealing = false; refresh(current);
}
function autoPick() { const r = Math.random(); if (r < 0.25) return 'g-news'; if (r < 0.55) return pick(GROUPS.slice(1)).id; return 'd-' + pick(CAST.filter((c) => !c.boss || Math.random() < 0.3)).id; }
function tick() { if (!settings.auto || document.hidden || busy || queue.length) return; if (Date.now() - lastRound >= settings.iv * 60000) round(autoPick()); }
export function talkNow() { if (busy || queue.length) { toast('会話の途中です'); return; } round(autoPick()); }

/* ---------- 一覧 ---------- */
const fmt = (t) => {
  const names = [...CAST.flatMap((c) => [c.n, c.s]), me()].map((x) => esc(x).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).sort((a, b) => b.length - a.length);
  return esc(t).replace(new RegExp('@(' + names.join('|') + ')(さん)?', 'g'), (m0, n) => `<span class="at${n === esc(me()) ? ' me' : ''}">${m0}</span>`);
};
const last = (id) => { const m = S(id).msgs; return m[m.length - 1]; };
function preview(c, l) {
  if (!l) return 'メッセージはまだありません';
  if (l.r === 'me') return 'あなた: ' + l.text;
  const t = l.text || (l.items ? 'リンクを共有しました' : '');
  return c.type === 'g' ? `${person(l.f).s}: ${t}` : t;
}
export function renderList() {
  const qs = $('chatSearch').value.trim();
  let arr = CONVS.map((c) => ({ c, l: last(c.id), s: S(c.id) }));
  if (filter === 'unread') arr = arr.filter((x) => x.s.u > 0);
  if (filter === 'group') arr = arr.filter((x) => x.c.type === 'g');
  if (filter === 'dm') arr = arr.filter((x) => x.c.type === 'd');
  if (qs) arr = arr.filter((x) => x.c.n.includes(qs) || (x.l && x.l.text.includes(qs)));
  arr.sort((a, b) => (b.l ? b.l.ts : 0) - (a.l ? a.l.ts : 0));
  $('convList').innerHTML = arr.map(({ c, l, s }) => {
    const ty = typing && typing.id === c.id;
    return `<li><button class="cell conv${s.u ? ' unread' : ''}" data-id="${c.id}">${avatar(c)}<span><span class="top"><span class="name">${esc(c.n)}</span><span class="sub">${c.type === 'g' ? `${c.members.length + 1}人` : esc(person(c.pid).role)}</span><time>${l ? when(l.ts) : ''}</time></span><span class="bot"><span class="pv${ty ? ' typing' : ''}">${ty ? '入力中…' : esc(preview(c, l))}</span>${s.at && s.u ? '<span class="pill at">@</span>' : ''}${s.u ? `<span class="pill">${s.u > 99 ? '99+' : s.u}</span>` : ''}</span></span></button></li>`;
  }).join('') || '<li class="empty">該当するチャットはありません</li>';
  setBadge('chat', CONVS.reduce((a, c) => a + S(c.id).u, 0));
}

/* ---------- 会話画面 ---------- */
function attachment(items, mi) {
  const [h, ...rest] = items;
  return `<div class="att"><button class="hero" data-n="${mi}:0">${h.img ? `<span class="img" style="background-image:url('${esc(h.img).replace(/'/g, '%27')}')"></span>` : ''}<span class="tx"><span class="src">${esc(h.source)}</span><b>${esc(h.title)}</b></span></button>${rest.map((n, i) => `<button class="row" data-n="${mi}:${i + 1}"><span><span class="t">${esc(n.title)}</span><small>${esc(n.source)}</small></span><span class="chev">${ICON.chev}</span></button>`).join('')}</div>`;
}
function renderThread(scrollMode) {
  if (!current) return;
  const c = conv(current), ms = S(current).msgs;
  let html = '', day = '', prev = null;
  ms.forEach((m, i) => {
    const dk = dayKey(new Date(m.ts));
    if (dk !== day) { html += `<div class="day">${dayLabel(m.ts)}</div>`; day = dk; prev = null; }
    if (m.r === 'me') {
      const nextMine = ms[i + 1] && ms[i + 1].r === 'me';
      html += `<div class="mine"><div class="bub">${fmt(m.text)}</div>${!nextMine ? `<span class="rd">${m.seen ? (c.type === 'd' ? '既読 ' : `既読 ${m.seen} `) : ''}${hm(new Date(m.ts))}</span>` : ''}</div>`;
      prev = null; return;
    }
    const p = person(m.f);
    const first = !prev || prev.f !== m.f || m.ts - prev.ts > 5 * 60000;
    const toMe = m.text.includes('@' + me());
    html += `<div class="msg${first ? ' first' : ''}">${avatar({ pid: p.id }, 's')}<div>${first ? `<div class="who"><b>${esc(p.n)}</b>${hm(new Date(m.ts))}</div>` : ''}<div class="bub${toMe ? ' tome' : ''}">${fmt(m.text)}</div>${m.items && m.items.length ? attachment(m.items, i) : ''}${m.ev ? `<button class="evchip" data-evid="${esc(m.ev.id)}">${ICON.cal}${esc(evLabel(m.ev))}〜 カレンダーに追加済み</button>` : ''}</div></div>`;
    prev = m;
  });
  if (typing && typing.id === current) {
    const p = person(typing.f), first = !prev || prev.f !== p.id;
    html += `<div class="msg${first ? ' first' : ''}">${avatar({ pid: p.id }, 's')}<div>${first ? `<div class="who"><b>${esc(p.n)}</b>入力中</div>` : ''}<div class="bub typing"><i></i><i></i><i></i></div></div></div>`;
  }
  if (!html) html = '<p class="empty">まだメッセージはありません</p>';
  const box = $('convBody'), near = box.scrollHeight - box.scrollTop - box.clientHeight < 160;
  $('thread').innerHTML = html;
  $('sendBtn').disabled = busy || queue.length > 0;
  if (scrollMode === 'jump' || near) requestAnimationFrame(() => box.scrollTo({ top: box.scrollHeight, behavior: scrollMode === 'jump' ? 'auto' : 'smooth' }));
}
function refresh(id) { renderList(); if (current && (!id || id === current)) renderThread(); }
export function openConv(id) {
  const c = conv(id); current = id;
  const s = S(id); s.u = 0; s.at = false; persist();
  $('convAv').innerHTML = avatar(c, 's'); $('convTitle').textContent = c.n;
  $('convSub').textContent = c.type === 'g' ? `${c.members.length + 1}人のメンバー` : `${person(c.pid).role}・${person(c.pid).beatLabel}`;
  $('composerInput').placeholder = `${c.n}へメッセージ`;
  openPanel('p-conv', () => { current = null; $('composerInput').blur(); renderList(); });
  renderThread('jump'); renderList();
}

/* ---------- 初回の会話履歴 ---------- */
function seed() {
  if (Object.keys(state).length) return;
  const now = Date.now();
  GROUPS.slice(1).forEach((g) => {
    let ts = now - 60000 * (50 + Math.random() * 200);
    groupPj(g, pick(members(g).filter((x) => !x.boss)), '').forEach((m) => { m.ts = ts; ts += 60000 * (1 + Math.random() * 5); S(g.id).msgs.push(m); if (m.ev) addEvent(m.ev); });
  });
  const plain = shuffle(DM_OPEN.filter((f) => f(null))), boss = shuffle(DM_BOSS); let j = 0;
  shuffle(CAST).forEach((p, k) => {
    let ts = now - 60000 * (15 + Math.random() * 240);
    dmLines(p, null, p.boss ? boss[0] : plain[j++ % plain.length]).forEach((m) => { m.ts = ts; ts += 60000; S('d-' + p.id).msgs.push(m); if (m.ev) addEvent(m.ev); });
    if (k < 2) S('d-' + p.id).u = S('d-' + p.id).msgs.length;
  });
  S('g-new').u = 1; S('g-news');
  persist();
}
export function resetChat() { state = {}; queue = []; save('queue', []); lastRound = 0; save('lastRound', 0); persist(); seed(); renderList(); }

/* ---------- 初期化 ---------- */
export function initChat() {
  seed(); renderList();
  $('convList').addEventListener('click', (e) => { const b = e.target.closest('[data-id]'); if (b) openConv(b.dataset.id); });
  $('chatSeg').addEventListener('click', (e) => { const b = e.target.closest('[data-f]'); if (!b) return; filter = b.dataset.f; for (const x of $('chatSeg').children) x.classList.toggle('on', x === b); renderList(); });
  $('chatSearch').addEventListener('input', renderList);
  $('thread').addEventListener('click', (e) => {
    const ev = e.target.closest('[data-evid]'); if (ev) { focusEvent(ev.dataset.evid); return; }
    const b = e.target.closest('[data-n]'); if (!b || !current) return;
    const [i, j] = b.dataset.n.split(':').map(Number); const n = S(current).msgs[i]?.items?.[j]; if (n) openArticle(n);
  });
  $('composer').addEventListener('submit', (e) => {
    e.preventDefault(); if (!current || busy || queue.length) return;
    const c = conv(current);
    const typed = $('composerInput').value.trim(), auto = !typed;
    const txt = typed || pick(SEND_AUTO[c.id === 'g-news' ? 'news' : c.type]);
    $('composerInput').value = '';
    S(current).msgs.push({ r: 'me', text: txt, ts: Date.now() }); persist();
    renderThread('jump'); round(current, txt, auto);
  });
  if (queue.length) setTimeout(reveal, 600);
  setTimeout(() => { if (!S('g-news').msgs.length && !busy && !queue.length) round('g-news'); }, 1600);
  setInterval(tick, 30000);
  setInterval(() => { if (!document.hidden && !panelOpen('p-conv')) renderList(); }, 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { tick(); renderList(); } });
}
