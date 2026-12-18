// チャット：グループと個人。メンバーが自動で会話を進める
import { $, esc, load, save, pick, shuffle, sleep, cut, hm, dayKey, dayLabel, when, greet, settings, ICON } from './util.js';
import { CAST, GROUPS, CONVS, conv, person, avatar } from './people.js';
import { getGenre, prefetch, getKeyword } from './feeds.js';
import { openPanel, closePanel, panelOpen, banner, setBadge, toast } from './ui.js';
import { openArticle } from './reader.js';
import { bump } from './store.js';
import { addEvent, at as atTime, nextWeekday, nextWorkday, dayWord, focusEvent, evLabel } from './calendar.js';

/* ---------- 状態 ---------- */
let state = load('chat', {});
const S = (id) => state[id] || (state[id] = { msgs: [], u: 0, at: false });
const persist = () => save('chat', state);
let queue = load('queue', []);
let lastRound = load('lastRound', 0);
// 複数の会話が同時に進む。building：返事を組み立て中の会話、workers：表示中の会話、typing：会話ごとの入力中の人
let current = null, filter = 'all';
const building = new Set(), workers = new Set(), typing = {};
const MAX_LIVE = 3;
const busyIn = (id) => building.has(id) || workers.has(id) || queue.some((q) => q.id === id);
const liveCount = () => new Set([...building, ...workers]).size;
const pending = []; // 会話の進行中に送ったメッセージへの返事待ち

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
  '事件': [
    (a) => `${greet()}。リスク情報として共有です。${q(a)}、取引先や業界への影響がないか念のため見ておきます。`,
    (a) => `社会面のニュースです。${q(a)}、コンプライアンス研修の事例にもなりそうです。`,
    (a, b) => `本日の事件関連です。${q(a)}と${q(b)}、続報が出たらまた共有します。`,
  ],
  '事故': [
    (a) => `${greet()}。総務から交通・災害情報です。${q(a)}、移動のご予定がある方はご注意ください。`,
    (a) => `念のため共有です。${q(a)}、出張や外出の予定に影響がないか確認をお願いします。`,
    (a, b) => `事故・災害関連の情報です。${q(a)}と${q(b)}、BCPの観点でも把握しておきます。`,
  ],
  '熱愛': [
    (a) => `${greet()}。芸能ニュースの共有です。${q(a)}、起用中のタレントのイメージにも関わるので念のため。`,
    (a) => `話題になっている件です。${q(a)}、SNSの反応もかなり大きいみたいです。`,
    (a, b) => `芸能関連のトピックです。${q(a)}と${q(b)}、広報としても動向を追っておきます。`,
  ],
  'ドラマ・映画': [
    (a) => `${greet()}。ドラマ・映画の話題です。${q(a)}、タイアップ先の候補としても気になっています。`,
    (a, b) => `今期の注目作の情報です。${q(a)}と${q(b)}、キャストの話題性が高いです。`,
  ],
  '配信作品': [
    (a) => `${greet()}。配信作品のニュースです。${q(a)}、視聴者層がうちのターゲットと重なりそうです。`,
    (a) => `配信サービスの動きを共有します。${q(a)}、話題になる前に押さえておきたいです。`,
  ],
  'クリエイター': [
    (a) => `${greet()}。クリエイター界隈の話題です。${q(a)}、インフルエンサー施策の参考になりそうです。`,
    (a) => `TikTok・YouTubeまわりの動きです。${q(a)}、若い層の反応がすごいです。`,
  ],
  'セレブコーデ': [
    (a) => `${greet()}。スタイリングの参考に。${q(a)}、着こなしが素敵で撮影のイメージにも使えそうです。`,
    (a, b) => `芸能人の私服・コーデ情報です。${q(a)}と${q(b)}、今季のムードがよく出ています。`,
  ],
  'プチプラ': [
    (a) => `${greet()}。プチプラ・量販の新作情報です。${q(a)}、価格帯の割に完成度が高いです。`,
    (a) => `量販ブランドの動きです。${q(a)}、コラボの売れ方が参考になりそうです。`,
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
  '総務部': [(p, i) => `${at(p)} ありがとうございます。社内への周知が必要か確認します。`, (p, i) => `${at(p)} 共有ありがとうございます。${q(i)}、総務でも把握しておきます。`],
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
const SEND_AUTO = { casual: ['お疲れさまです！', 'みなさん、お昼どうしますか？', 'そろそろ年末ですね〜'], news: ['最新の動向、共有お願いできますか？', '直近で押さえておくべきニュースはありますか？'], g: ['進捗いかがでしょうか？', '資料確認しました。問題なさそうです。', '次回の打ち合わせの議題、何かありますか？'], d: ['お疲れさまです。少しよろしいでしょうか。', '先ほどの件、ありがとうございました。', '資料確認しました。問題なさそうです。'] };

/* ---------- 会話の組み立て ---------- */
const members = (g) => g.members.map(person);
const bossLast = (a) => { const i = a.findIndex((c) => c.boss); if (i >= 0 && i < a.length - 1) a.push(a.splice(i, 1)[0]); return a; };
const msg = (pid, text, items) => ({ r: 'bot', f: pid, text, ...(items ? { items } : {}) });
// 担当ジャンルの記事が取れないときに代わりに使うジャンル
const FALLBACK = { '事件': '総合', '事故': '総合', '熱愛': 'エンタメ', 'ドラマ・映画': 'エンタメ', '配信作品': '動画', 'クリエイター': 'SNS', 'セレブコーデ': 'ファッション', 'プチプラ': 'ファッション', 'SNS': 'IT・テック', '動画': 'エンタメ', 'コスメ': 'エンタメ', 'ファッション': 'エンタメ', '音楽': 'エンタメ', '女性タレント': 'エンタメ', 'エンタメ': '総合', '経済': '総合', 'IT・テック': '総合' };
async function newsFor(genre, n = 5) {
  let items = []; try { items = await getGenre(genre); } catch {}
  if (items.length < n && FALLBACK[genre]) { try { items = [...items, ...(await getGenre(FALLBACK[genre]))]; } catch {} }
  const seen = new Set(Object.values(state).flatMap((s) => s.msgs.flatMap((m) => (m.items || []).map((x) => x.title))));
  let pool = items.filter((x) => !seen.has(x.title)); if (pool.length < n) pool = items;
  return shuffle(pool.slice(0, 14)).slice(0, n);
}
/* ---------- 好きなキーワードの記事 ---------- */
const honor = (k) => (/^[A-Za-z0-9]/.test(k) ? k : `${k}さん`);
const KW_SHARE = {
  'ファッション': [(k, a) => `${honor(k)}、相変わらずオシャレですね…！${q(a)}、スタイリングがすごく参考になります。`, (k, a) => `${honor(k)}の最新情報です。${q(a)}、着こなしが本当に素敵で、撮影の参考にしたいです。`],
  '音楽': [(k, a) => `${k}の新しい情報です！${q(a)}、${me()}さんも好きでしたよね？`, (k, a) => `${k}の話題がありました。${q(a)}、タイアップの候補としても気になります。`],
  '女性タレント': [(k, a) => `${honor(k)}の最新ニュースです。${q(a)}、雰囲気がとても素敵です。`],
  '_': [(k, a) => `${k}の話題がありました。${q(a)}、チェックしておいてください！`, (k, a) => `${me()}さん、${k}のニュースが出てましたよ。${q(a)}`],
};
const kwShare = (p, k, a) => pick(KW_SHARE[p.beat] || KW_SHARE['_'])(k, a);
async function kwNews(p, n) {
  const ks = (settings.keywords || []).filter((x) => x.p === p.id); if (!ks.length) return null;
  const k = pick(ks).k; let items = [];
  try { items = await getKeyword(k); } catch {}
  const seen = new Set(Object.values(state).flatMap((s) => s.msgs.flatMap((m) => (m.items || []).map((x) => x.title))));
  let pool = items.filter((x) => !seen.has(x.title)); if (pool.length < n) pool = items;
  const its = shuffle(pool.slice(0, 8)).slice(0, n);
  return its.length ? { k, its } : null;
}
async function groupNews(g, sharer, userTxt) {
  if (Math.random() < 0.35) { const kn = await kwNews(sharer, 3); if (kn) { prefetch(kn.its); const out = [msg(sharer.id, (userTxt ? `${atMe()} 承知しました。` : '') + kwShare(sharer, kn.k, kn.its[0]), kn.its)]; const { b } = cast(g, sharer); if (b) out.push(msg(b.id, pick([`${at(sharer.id)} 私も好きです！`, `${at(sharer.id)} ありがとうございます、あとで読みます。`, '話題になってますよね。']))); return out; } }
  const its = await newsFor(sharer.beat); if (!its.length) return groupPj(g, sharer, userTxt);
  prefetch(its);
  const lead = userTxt ? `${atMe()} 承知しました。` : '';
  const out = [msg(sharer.id, lead + shareText(sharer, its[0], its[1]), its)];
  const others = bossLast(shuffle(members(g).filter((c) => c !== sharer)).slice(0, 1 + Math.floor(Math.random() * Math.min(3, g.members.length - 1))));
  const askAt = Math.floor(Math.random() * others.length); let prev = sharer;
  others.forEach((c, i) => { const it = its[(i + 1) % its.length]; out.push(msg(c.id, i === askAt && !c.boss ? pick(NEWS_ASK)(it) : pick(NEWS_REACT[c.role])(prev.id, it))); prev = c; });
  return out;
}
/* ---------- 仕事のやり取り（台本形式：返事が話題に合うように） ---------- */
// a = 話し始める人、b・c = ほかのメンバー、boss = 部長（グループにいる場合）
const PJ_SCRIPTS = [
  (g, { a, b, boss }) => [[a, `${greet()}。${g.pj}の進捗です。${pick(g.work)}は予定どおり${pick([40, 50, 60, 70, 80])}%まで来ています。`], [b, `${at(a.id)} ありがとうございます。この調子でいきましょう。`], [boss, pick(PJ_BOSS)()]],
  (g, { a, b }) => { const d = pick(g.docs); return [[a, `${d}を更新して、共有フォルダに入れました。お手すきの際にご確認お願いします。`], [b, `${at(a.id)} ありがとうございます。確認して本日中にコメントします。`], [a, `${atMe()}、もしお時間あれば${d}を一度見ていただけると助かります。`]]; },
  (g, { a, b, boss }) => [[a, `${pick(g.work)}の件、少しスケジュールが押しています。金曜までにリカバリー案を共有します。`], [boss, '了解。必要なら、ほかのメンバーにも遠慮なく協力を頼んでください。'], [b, '私の方で手伝えることがあれば言ってください！']],
  (g, { a, b }) => [[a, `本日${pick(['14時', '15時', '16時'])}に先方が来社されます。受付の対応をお願いできる方はいますか？`], [b, '私、対応できます！'], [a, `${at(b.id)} 助かります、ありがとうございます！`]],
  (g, { a, b, boss }) => [[a, `今月の数字、速報で前月比${pick([3, 5, 8, 12])}%増でした。詳細は次の打ち合わせで共有します。`], [b, 'おお、すごいですね！'], [boss, 'みんなの頑張りの成果ですね。引き続きよろしく。']],
  (g, { a, b }) => { const d = pick(g.docs); return [[a, `${d}のレビューをお願いします。コメントは明日中にいただけると助かります。`], [b, '承知しました。午後に見ておきます。'], [a, `${atMe()}、${me()}さんにも一度見てもらえると心強いです。`]]; },
  (g, { a, b, boss }) => [[a, '稟議、部長承認まで通りました。ご協力ありがとうございました！'], [b, 'お疲れさまでした！'], [boss, '内容がよくまとまっていました。次も頼みます。']],
  (g, { a, b }) => { const it = person('onodera'); const r = g.members.includes('onodera') && a.id !== 'onodera' ? it : b; return [[a, '会議室Aのプロジェクター、調子が悪いみたいです…'], [r, `${at(a.id)} ${r.id === 'onodera' ? '確認しに行きます。急ぎなら会議室Cのものを使ってください。' : '情報システム部に連絡しておきますね。'}`], [a, 'ありがとうございます、助かります！']]; },
  (g, { a, b, boss }) => [[a, `${pick(g.work)}の件、先方から前向きな返事をもらえました！`], [b, 'やりましたね！'], [boss, 'いい流れですね。詰めの部分もよろしく。']],
  (g, { a, b }) => [[a, `${pick(g.work)}の件、先方から追加の要望が届いています。詳細は後ほどメールで共有します。`], [b, `${at(a.id)} 承知しました。内容を見て、対応できそうか確認します。`]],
  (g, { a, b, c }) => [[a, `${pick(g.work)}、たたき台を作りました。方向性だけでも見ていただけると助かります。`], [b, '見ました！方向性はこれで良さそうです。'], [c, '細かい点は、明日の打ち合わせで話しましょう。']],
  (g, { a, b }) => { const w = shuffle(g.work); return [[a, `明日の打ち合わせの議題は、${w[0]}と${w[1] || w[0]}で進めようと思います。追加があれば教えてください。`], [b, '了解です。資料を準備しておきます。'], [a, `${atMe()}、ほかに入れたい議題があれば教えてください。`]]; },
];

/* ---------- 雑談・プライベートな話題 ---------- */
function lunchEv(place, a) {
  const now = new Date(); if (now.getHours() >= 12) return null;
  const d = new Date(); const start = atTime(d, '12:15');
  return { id: `chat-lunch-${dayKey()}`, title: `ランチ（${place}）`, start, end: start + 45 * 60000, place: '駅前', org: a.n, members: [a.n, me()], src: 'chat', conv: 'g-chat', tone: 3 };
}
function partyEv(a) {
  const d = nextWeekday('金曜'), start = atTime(d, '19:00');
  return { id: `chat-party-${dayKey(d)}`, title: '忘年会', start, end: start + 150 * 60000, place: '駅前の居酒屋（予約済み）', org: a.n, members: ['部署のみなさん', me()], src: 'chat', conv: 'g-chat', tone: 4 };
}
const SMALL = [
  ({ a, b, c }) => [[a, `出張のお土産、${pick(['京都の八ツ橋', '博多の明太子せんべい', '北海道のバターサンド', '仙台のずんだ餅', '名古屋のういろう'])}を休憩スペースに置いておきました！よかったらどうぞ。`], [b, 'ありがとうございます！さっそくいただきます。'], [c, `${at(a.id)} あれ美味しいですよね。午後の楽しみにします。`]],
  ({ a, b }) => { const food = pick(['タイ料理のお店', 'ベーグル屋さん', '定食屋さん', 'スパイスカレーのお店']); return [[a, `今日のランチ、駅前に新しくできた${food}に行ってみませんか？`], [b, 'いいですね！12時過ぎに出ますか？'], [a, `そうしましょう。${atMe()}もよかったらぜひ！`, lunchEv(food, a)]]; },
  ({ a, b }) => [[a, `週末、${pick(['高尾山に紅葉を見に', '友人と鎌倉に', '家族でキャンプに', '話題の映画を観に'])}行ってきました。`], [b, 'いいですね！混んでませんでした？'], [a, '朝早めに出たので、意外と空いてました。おすすめです。']],
  ({ a, b, c }) => [[a, '明日は雨らしいので、傘を忘れずに…！'], [b, '助かります。置き傘がないので、帰りに買って帰ります。'], [c, '電車も遅れそうですね。早めに出ます。']],
  ({ a, b, c, boss }) => { const ev = partyEv(a), d = new Date(ev.start); return [[a, `今年の忘年会、${d.getMonth() + 1}/${d.getDate()}（金）の19時からで予約しました。お店は駅前の居酒屋です！`, ev], [b, '鍋がいいなと思ってたので嬉しいです！'], [c, '楽しみにしてます笑'], [boss, '今年もみんなお疲れさま。当日はゆっくり楽しみましょう。']]; },
  ({ b, c }) => [[person('hayase'), 'うちの猫が朝からキーボードの上で寝ていて、在宅の日は仕事になりません…笑'], [b, 'かわいすぎます。今度写真を見せてください！'], [c, 'アイコンの子ですよね？癒やされます。']],
  ({ a, b }) => [[a, '最近ジムに通い始めたんですが、筋肉痛で階段がつらいです…'], [b, 'わかります笑 最初の1週間が山ですよね。応援してます！']],
  ({ a, b }) => [[a, `1階のカフェ、期間限定の${pick(['ピスタチオラテ', 'ほうじ茶ラテ', 'いちごミルクラテ', 'チョコレートラテ'])}が出てました。おすすめです。`], [b, '情報ありがとうございます！午後に買いに行きます。']],
  ({ a, b, c }) => [[a, '昨日の試合、見ました？最後すごかったですね。'], [b, '見ました！延長まで見ちゃって寝不足です笑'], [c, 'ハイライトだけ見ました。あの逆転はしびれますね。']],
  ({ a, b }) => [[a, '年末年始は、どこか行かれるんですか？'], [b, '実家に帰ります。新幹線の予約を取るのが大変でした…'], [a, 'お疲れさまです笑 気をつけて帰ってくださいね。']],
  ({ a, b, c }) => [[a, '差し入れのお菓子、デスクの横に置いておきました。チョコ系です！'], [b, 'ちょうど甘いものが欲しかったです、ありがとうございます！'], [c, 'いただきます！']],
  ({ a, b }) => [[a, '最寄り駅のホーム工事で、今週は電車がすごく混んでます…'], [b, '大変ですね…。時差出勤も使っちゃいましょう。']],
  ({ a, b }) => [[a, `${at(b.id)} この前おすすめしてもらったお店、行ってきました！すごく美味しかったです。`], [b, 'あそこいいですよね。次はランチも行ってみてください。']],
  ({ a, b, c }) => [[a, 'そろそろ大掃除の季節ですね…。デスク周りから片付けないと笑'], [b, '私は書類の山が…今週中にやります。'], [c, 'シュレッダーが混みそうなので、早めがおすすめです笑']],
];
// 個人チャットのプライベートな話題
const DM_PRIVATE = [
  (p) => { const food = pick(['駅前のタイ料理', '新しいベーグル屋さん', 'いつもの定食屋さん']); const ev = lunchEv(food, p); return [`${greet()}。今日のお昼、もう決まってます？よかったら${food}に行きませんか？`, ...(ev ? [{ ev: { ...ev, id: `chat-lunch-${dayKey()}-${p.id}`, conv: 'd-' + p.id, members: [p.n, me()] } }] : [])]; },
  () => ['この前教えてもらったお店、行ってきました！すごく美味しかったです。'],
  () => [`週末は何かされてました？私は${pick(['ずっと家で映画を観てました', '友達とカフェ巡りをしてました', '部屋の大掃除をしてました'])}笑`],
  () => ['寒くなってきたので、体調に気をつけてくださいね。', '私は昨日から少し喉が痛くて…今日は早めに寝ます。'],
  () => [`${me()}さん、甘いものはお好きでしたっけ？`, 'いただいたお菓子が余っているので、よかったら取りに来てください！'],
  () => ['来週の忘年会、参加されますか？幹事なので人数を確認しています！'],
  () => ['今朝の電車、すごく混んでませんでした？遅延で10分遅れました…'],
];
const DM_CASUAL_ACK = ['ですよね〜笑', 'ぜひぜひ！', 'ありがとうございます、楽しみにしてます！', 'またゆっくり話しましょう！', 'うれしいです笑'];

// 台本から発言の列を作る（誰もいない役の行は飛ばす）
function cast(g, starter) {
  const others = shuffle(members(g).filter((c) => c !== starter && !c.boss));
  return { a: starter, b: others[0], c: others[1], boss: members(g).find((c) => c.boss && c !== starter) };
}
function play(lines) {
  return lines.filter((l) => l && l[0] && l[1]).map(([p, text, ev]) => { const m = msg(p.id, text); if (ev) m.ev = ev; return m; });
}
function smallTalk(g, starter, userTxt) {
  const lines = play(pick(SMALL)(cast(g, starter)));
  if (userTxt && lines[0]) lines.unshift(msg(lines[0].f, `${atMe()} ${pick(['お疲れさまです！', 'ありがとうございます！'])}`));
  for (const m of lines) m.casual = true;
  return lines;
}
function groupPj(g, sharer, userTxt) {
  if (Math.random() < 0.3) {
    const mt = pjMeeting(g, sharer);
    const first = msg(sharer.id, (userTxt ? `${atMe()} ありがとうございます。` : '') + mt.text); first.ev = mt.ev;
    const { b, boss } = cast(g, sharer);
    return [first, ...play([[b, pick(['承知しました。その日程で調整します。', '大丈夫です！参加します。'])], [boss, Math.random() < 0.5 ? '了解です。私も参加します。' : null]])];
  }
  const out = play(pick(PJ_SCRIPTS)(g, cast(g, sharer)));
  if (userTxt && out[0]) out[0].text = `${atMe()} ありがとうございます。` + out[0].text;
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
    const last = [...S('d-' + p.id).msgs].reverse().find((m) => m.r === 'bot');
    const out = [msg(p.id, pick(last && last.casual ? DM_CASUAL_ACK : DM_ACK))];
    if (!p.boss && (auto || Math.random() < 0.6)) {
      const kn = Math.random() < 0.6 ? await kwNews(p, 2) : null;
      if (kn) { prefetch(kn.its); out.push(msg(p.id, kwShare(p, kn.k, kn.its[0]), kn.its)); return out; }
      const its = await newsFor(p.beat, 2); if (its[0]) { prefetch(its); out.push(msg(p.id, pick(['ちなみに、こちらの記事はご覧になりましたか？', `あと、${TOPIC_WORD[p.beat] || '最近'}の話題で気になったものを共有しますね。`, 'ついでに、これも面白かったので置いておきます。']), its)); } }
    return out;
  }
  // ときどきプライベートな話題
  if (!p.boss && Math.random() < 0.3) {
    const lines = pick(DM_PRIVATE)(p), out = [];
    for (const l of lines) { if (typeof l === 'string') out.push(Object.assign(msg(p.id, l), { casual: true })); else if (out.length && l.ev) out[out.length - 1].ev = l.ev; }
    return out;
  }
  // 好きなキーワードの担当なら、その記事を優先して送ってくる
  if (Math.random() < 0.55) { const kn = await kwNews(p, 2); if (kn) { prefetch(kn.its); return [msg(p.id, `${greet()}。` + kwShare(p, kn.k, kn.its[0]), kn.its)]; } }
  // 担当のある人は、個人チャットでも多くの場合、担当ジャンルの記事を送ってくる
  if (!p.boss && Math.random() < 0.65) {
    const its = await newsFor(p.beat, 1 + Math.floor(Math.random() * 2));
    if (its[0]) { prefetch(its); return [msg(p.id, shareText(p, its[0], its[1]) + pick(['', ` ${me()}さんの意見も聞きたいです。`, ' お時間あるときにどうぞ。']), its)]; }
  }
  const its = await newsFor(p.beat, 1); if (its[0]) prefetch(its);
  return dmLines(p, its[0]);
}

/* ---------- 進行 ---------- */
async function round(id, userTxt, auto) {
  if (busyIn(id)) return;
  building.add(id); lastRound = Date.now(); save('lastRound', lastRound);
  const c = conv(id); let ms = [];
  const sharer = c.type === 'd' ? person(c.pid) : wPick(members(c).filter((x) => !x.boss));
  if (userTxt) { typing[id] = [sharer.id]; refresh(id); }
  try {
    if (c.type === 'd') ms = await dmRound(sharer, userTxt, auto);
    else if (c.casual) ms = Math.random() < 0.2 ? await groupNews({ ...c }, pick(members(c).filter((x) => ['エンタメ', 'コスメ', 'ファッション', '音楽', '女性タレント', 'ドラマ・映画', '配信作品', 'クリエイター', 'セレブコーデ', 'プチプラ', '熱愛'].includes(x.beat))), userTxt) : smallTalk(c, sharer, userTxt);
    else if (c.id !== 'g-news' && Math.random() < (c.newsOnly ? 0.06 : 0.12)) ms = smallTalk(c, sharer, userTxt);
    else ms = (c.id === 'g-news' || c.newsOnly || Math.random() < (userTxt ? 0.7 : 0.45)) ? await groupNews(c, sharer, userTxt) : groupPj(c, sharer, userTxt);
  } catch { ms = []; }
  if (!ms.length && userTxt) ms = [msg(sharer.id, `${atMe()} 承知しました。確認して後ほどご連絡します。`)];
  queue.push(...ms.map((m) => ({ id, m }))); save('queue', queue); building.delete(id); if (!ms.length) delete typing[id]; reveal();
}
// 会話ごとに別々に表示する。グループでは次の人も先に打ち始めるので、入力中が重なる
function reveal() { for (const id of new Set(queue.map((q) => q.id))) if (!workers.has(id)) work(id); }
async function work(id) {
  workers.add(id);
  const c = conv(id);
  while (true) {
    const k = queue.findIndex((q) => q.id === id); if (k < 0) break;
    const { m } = queue[k];
    const nx = queue.find((q, j) => j > k && q.id === id);
    typing[id] = [m.f]; if (c.type === 'g' && nx && nx.m.f !== m.f && Math.random() < 0.6) typing[id].push(nx.m.f);
    refresh(id);
    await sleep(Math.min(4200, 1100 + m.text.length * 26) * (typing[id].length > 1 ? 0.8 : 1));
    queue.splice(queue.indexOf(queue.find((q) => q.m === m)), 1); save('queue', queue);
    m.ts = Date.now();
    const s = S(id); s.msgs.push(m); s.msgs = s.msgs.slice(-80);
    if (m.ev) addEvent(m.ev);
    // 自分の直前の発言に既読を付ける
    for (let i = s.msgs.length - 2; i >= 0 && s.msgs[i].r === 'me'; i--) s.msgs[i].seen = c.type === 'd' ? 1 : Math.max(1, c.members.length - Math.floor(Math.random() * 2));
    const toMe = m.text.includes('@' + me());
    if (current !== id) {
      s.u++; if (toMe) s.at = true;
      const p = person(m.f);
      if (c.type === 'd' || toMe) banner(avatar({ pid: p.id }, 'l'), c.type === 'd' ? p.n : `${c.n}・${p.s}`, m.text.replace(/\s+/g, ' '), () => openConv(id));
    }
    // 先に打ち始めていた人は、入力中のまま残す
    typing[id] = (typing[id] || []).filter((f) => f !== m.f || (nx && nx.m.f === f));
    persist(); refresh(id);
    await sleep(typing[id].length ? 250 + Math.random() * 400 : 500 + Math.random() * 900);
  }
  delete typing[id]; workers.delete(id); refresh(id);
  const k = pending.findIndex((x) => x[0] === id);
  if (k >= 0) { const [pid, t, a] = pending.splice(k, 1)[0]; setTimeout(() => round(pid, t, a), 600); }
}
/* ---------- 勤務時間に合わせた動き ---------- */
// 平日9〜18時は活発、昼休みは雑談多め、夜・早朝・休日は静か
function mood() {
  const d = new Date(), h = d.getHours() + d.getMinutes() / 60, we = d.getDay() === 0 || d.getDay() === 6;
  if (we) return { rate: 0.2, casual: true };
  if (h >= 12 && h < 13) return { rate: 0.8, lunch: true };
  if (h >= 9 && h < 18.5) return { rate: 1 };
  if (h >= 8 && h < 21) return { rate: 0.45, casual: Math.random() < 0.6 };
  return { rate: 0.15, casual: true };
}
function autoPickFor(md) {
  if (md.lunch && Math.random() < 0.55) return 'g-chat';
  if (md.casual) return Math.random() < 0.5 ? 'g-chat' : 'd-' + wPick(CAST.filter((c) => !c.boss)).id;
  return autoPick();
}
// メンションに返事をしないまま25分たつと、一度だけ催促が来る
const NUDGE = [() => `${atMe()} 先ほどの件、お手すきの際にご確認いただけますか？`, () => `${atMe()} お忙しいところすみません、先ほどの件いかがでしょう？`, () => `${atMe()} 念のためのリマインドです。急ぎではないので、確認だけお願いします！`];
function nudge() {
  if (mood().rate < 1) return false;
  for (const c of CONVS) {
    const ms = S(c.id).msgs; let i = ms.length - 1;
    for (; i >= 0; i--) if (ms[i].r === 'me' || (ms[i].r === 'bot' && ms[i].text.includes('@' + me()))) break;
    const m = ms[i];
    if (!m || m.r !== 'bot' || m.nudged || Date.now() - m.ts < 25 * 60000 || Date.now() - m.ts > 6 * 3600000) continue;
    m.nudged = true; persist();
    queue.push({ id: c.id, m: msg(m.f, pick(NUDGE)()) }); save('queue', queue); reveal();
    return true;
  }
  return false;
}
// メールの返信などをきっかけに、個人チャットへ一言届ける
/* ---------- キーワードの新着通知 ---------- */
const KW_ALERT = [(k, a) => `速報です！${k}の新しい記事が出ていました。${q(a)}`, (k, a) => `${me()}さん、${k}の新着です。${q(a)}、出たばかりみたいです！`, (k, a) => `いま${k}のニュースが上がってました。${q(a)}、取り急ぎ共有します。`];
let kwSeen = load('kwseen', {}), kwBusy = false;
export async function watchKeywords() {
  if (kwBusy || document.hidden || settings.kwNotify === false) return;
  kwBusy = true;
  try {
    for (const { k, p } of settings.keywords || []) {
      const person = CAST.find((c) => c.id === p); if (!person) continue;
      let items = []; try { items = await getKeyword(k, true); } catch { continue; }
      if (!items.length) continue;
      const first = !kwSeen[k], seen = new Set(kwSeen[k] || []);
      const fresh = items.filter((x) => !seen.has(x.title) && (!x.ts || Date.now() - x.ts < 24 * 3600000));
      kwSeen[k] = [...new Set([...items.map((x) => x.title), ...(kwSeen[k] || [])])].slice(0, 120);
      save('kwseen', kwSeen);
      if (first || !fresh.length) continue;   // 初回は既存の記事を既読扱いにするだけ
      const its = fresh.slice(0, 2); prefetch(its);
      queue.push({ id: 'd-' + person.id, m: msg(person.id, pick(KW_ALERT)(k, its[0]), its) });
      save('queue', queue); reveal();
    }
  } finally { kwBusy = false; }
}
export function ping(pid, text, delay = 20000) {
  setTimeout(() => { queue.push({ id: 'd-' + pid, m: msg(pid, text) }); save('queue', queue); reveal(); }, delay);
}
/* ---------- ユーザーの好みに合わせた比重 ---------- */
// 好き：音楽・ファッション・コスメ・タレント・ドラマ映画・SNS／ほぼ不要：経済・IT・ゲーム／知っておく枠は控えめ
const PREF = { '音楽': 3, 'ファッション': 3, '女性タレント': 3, 'セレブコーデ': 2.8, 'プチプラ': 2.4, 'コスメ': 2.6, 'エンタメ': 2.6, 'ドラマ・映画': 2.6, '配信作品': 2.6, 'SNS': 2.2, 'クリエイター': 2.2, '動画': 1.8, '熱愛': 1.4, '事件': 1, '事故': 0.8, '総合': 0.6, '経済': 0.5, 'IT・テック': 0.4, 'スポーツ': 0, 'ゲーム': 0 };
const wPick = (arr) => { const w = arr.map((p) => ((PREF[p.beat] ?? 1) + 0.05) * (S('d-' + p.id).msgs.length < 8 ? 3 : 1)); let r = Math.random() * w.reduce((a, b) => a + b, 0); for (let i = 0; i < arr.length; i++) if ((r -= w[i]) <= 0) return arr[i]; return arr[arr.length - 1]; };
function autoPick() { const r = Math.random(); if (r < 0.12) return 'g-news'; if (r < 0.25) return 'g-chat'; if (r < 0.45) return pick(GROUPS.filter((g) => g.newsOnly && g.id !== 'g-money')).id; if (r < 0.58) return pick(GROUPS.filter((g) => g.id !== 'g-news' && g.id !== 'g-chat' && (!g.newsOnly || g.id === 'g-money'))).id; return 'd-' + wPick(CAST.filter((c) => !c.boss || Math.random() < 0.3)).id; }
function tick() {
  if (!settings.auto || document.hidden || liveCount() >= MAX_LIVE) return;
  if (nudge()) return;
  const md = mood();
  if (Date.now() - lastRound < settings.iv * 60000 / md.rate) return;
  // ときどき2〜3か所で同時に会話が始まる
  const n = Math.min(MAX_LIVE - liveCount(), md.rate >= 0.8 && Math.random() < 0.45 ? (Math.random() < 0.35 ? 3 : 2) : 1);
  const ids = new Set(); for (let t = 0; ids.size < n && t < 10; t++) { const id = autoPickFor(md); if (!busyIn(id)) ids.add(id); }
  [...ids].forEach((id, k) => setTimeout(() => round(id), k * (1500 + Math.random() * 3000)));
}
export function talkNow() { const id = autoPick(); if (busyIn(id)) { toast('会話の途中です'); return; } round(id); }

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
    const ty = typing[c.id] && typing[c.id].length;
    return `<li><button class="cell conv${s.u ? ' unread' : ''}" data-id="${c.id}">${avatar(c)}<span><span class="top"><span class="name">${esc(c.n)}</span><span class="sub">${c.type === 'g' ? `${c.members.length + 1}人` : esc(person(c.pid).role)}</span><time>${l ? when(l.ts) : ''}</time></span><span class="bot"><span class="pv${ty ? ' typing' : ''}">${ty ? (typing[c.id].length > 1 ? `${typing[c.id].map((f) => person(f).s).join('・')}が入力中…` : '入力中…') : esc(preview(c, l))}</span>${s.at && s.u ? '<span class="pill at">@</span>' : ''}${s.u ? `<span class="pill">${s.u > 99 ? '99+' : s.u}</span>` : ''}</span></span></button></li>`;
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
  for (const f of typing[current] || []) {
    const p = person(f), first = !prev || prev.f !== p.id;
    html += `<div class="msg${first ? ' first' : ''}">${avatar({ pid: p.id }, 's')}<div>${first ? `<div class="who"><b>${esc(p.n)}</b>入力中</div>` : ''}<div class="bub typing"><i></i><i></i><i></i></div></div></div>`;
    prev = { f: p.id };
  }
  if (!html) html = '<p class="empty">まだメッセージはありません</p>';
  const box = $('convBody'), near = box.scrollHeight - box.scrollTop - box.clientHeight < 160;
  $('thread').innerHTML = html;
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
    (g.casual ? smallTalk : groupPj)(g, pick(members(g).filter((x) => !x.boss)), '').forEach((m) => { m.ts = ts; ts += 60000 * (1 + Math.random() * 5); S(g.id).msgs.push(m); if (m.ev) addEvent(m.ev); });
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
// 後から増えたメンバー・グループ：まだ会話が無ければ、着任の挨拶とグループの立ち上げを届ける
const HELLO = [
  (p, g) => [`${me()}さん、はじめまして。${p.role}の${p.s}です。${g ? g.n + 'に配属になりました。' : ''}${p.beatLabel}を担当しています。`, `気になるニュースがあれば随時共有しますので、よろしくお願いします！`],
  (p, g) => [`お疲れさまです、${p.role}の${p.n}です。本日から${g ? g.n + 'で' : ''}${p.beatLabel}を担当します。`, `${me()}さんにも関係しそうな話題は、こちらで直接お送りしますね。`],
];
function seedNew() {
  const now = Date.now(); let n = 0;
  GROUPS.filter((g) => g.newsOnly && !S(g.id).msgs.length).forEach((g, i) => {
    let ts = now - 60000 * (40 + i * 9);
    groupPj(g, pick(members(g).filter((x) => !x.boss)), '').forEach((m) => { m.ts = ts; ts += 60000 * (1 + Math.random() * 3); S(g.id).msgs.push(m); });
    S(g.id).u = 1;
  });
  CAST.filter((p) => !S('d-' + p.id).msgs.length).forEach((p) => {
    const g = GROUPS.find((x) => x.newsOnly && x.members.includes(p.id));
    queue.push(...pick(HELLO)(p, g).map((t) => ({ id: 'd-' + p.id, m: msg(p.id, t) }))); n++;
  });
  if (n || queue.length) { save('queue', queue); persist(); setTimeout(reveal, 4000); }
}
export function initChat() {
  setTimeout(watchKeywords, 15000); setInterval(watchKeywords, 8 * 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(watchKeywords, 3000); });
  seed(); seedNew(); renderList();
  $('convList').addEventListener('click', (e) => { const b = e.target.closest('[data-id]'); if (b) openConv(b.dataset.id); });
  $('chatSeg').addEventListener('click', (e) => { const b = e.target.closest('[data-f]'); if (!b) return; filter = b.dataset.f; for (const x of $('chatSeg').children) x.classList.toggle('on', x === b); renderList(); });
  $('chatSearch').addEventListener('input', renderList);
  $('thread').addEventListener('click', (e) => {
    const ev = e.target.closest('[data-evid]'); if (ev) { focusEvent(ev.dataset.evid); return; }
    const b = e.target.closest('[data-n]'); if (!b || !current) return;
    const [i, j] = b.dataset.n.split(':').map(Number); const n = S(current).msgs[i]?.items?.[j]; if (n) openArticle(n);
  });
  $('composer').addEventListener('submit', (e) => {
    e.preventDefault(); if (!current) return;
    const c = conv(current);
    const typed = $('composerInput').value.trim(), auto = !typed;
    const txt = typed || pick(SEND_AUTO[c.casual ? 'casual' : c.id === 'g-news' ? 'news' : c.type]);
    $('composerInput').value = '';
    S(current).msgs.push({ r: 'me', text: txt, ts: Date.now() }); persist(); bump('sent');
    renderThread('jump');
    if (busyIn(current)) pending.push([current, txt, auto]); else round(current, txt, auto);
  });
  if (queue.length) setTimeout(reveal, 600);
  setTimeout(() => { if (!S('g-news').msgs.length && !busyIn('g-news')) round('g-news'); }, 1600);
  setInterval(tick, 30000);
  setInterval(() => { if (!document.hidden && !panelOpen('p-conv')) renderList(); }, 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { tick(); renderList(); } });
}
