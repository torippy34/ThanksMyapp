// メール：1時間に3件ほど、時刻に応じて届く業務メール
import { $, esc, load, save, rng, hash, dayKey, dateJa, hm, when, dayLabel, settings, ICON } from './util.js';
import { CAST, GROUPS, senderAvatar } from './people.js';
import { cachedGenre } from './feeds.js';
import { openPanel, closePanel, setBadge, banner, toast } from './ui.js';
import { openArticle } from './reader.js';
import { addEvent, at, nextWorkday, focusEvent, evLabel, updateEvent } from './calendar.js';
import { openSheet, closeSheets } from './ui.js';
import { ping } from './chat.js';
import { bump } from './store.js';

const D = 'example.co.jp';
const PJ = ['新規事業検討', 'Webリニューアル', 'マーケティング部', '広報チーム', '業界動向共有'];
const sig = (dept, name, ext) => `\n\n――――――――――――\n${dept} ${name}\n内線 ${ext}`;
const T = [
  { w: 4, f: (r, ts) => { const p = (a) => a[Math.floor(r() * a.length)]; const pj = p(PJ), tm = p(['10:00', '11:00', '13:30', '14:00', '15:00', '16:30']), org = p(CAST), oth = p(CAST.filter((x) => x !== org)), place = p(['会議室A（5F）', '会議室C（7F）', 'オンライン（Teams）']), mins = p([30, 60, 60, 90]);
    let d = new Date(ts); for (let k = Math.floor(r() * 4); k > 0; k--) d = nextWorkday(d);
    if (at(d, tm) < ts + 3600000 || d.getDay() % 6 === 0) d = nextWorkday(d); // 当日は届いた時刻より後だけ
    const start = at(d, tm), end = start + mins * 60000, et = new Date(end);
    return { from: '予定表', addr: 'calendar@' + D, kind: 'cal', tag: '会議', sub: `招待：${pj} 打ち合わせ（${d.getMonth() + 1}/${d.getDate()} ${tm}）`,
      event: { title: `${pj} 打ち合わせ`, start, end, place, org: org.n, members: [org.n, oth.n, settings.me], tone: org.t },
      body: `${org.n}さんから会議の招待が届いています。\n\n件名　${pj} 打ち合わせ\n日時　${dateJa(d)} ${tm}〜${hm(et)}（${mins}分）\n場所　${place}\n主催　${org.n}\n参加　${org.n}、${oth.n}、${settings.me}\n\n議題\n・前回の宿題事項の確認\n・進捗状況の共有\n・今後のスケジュール\n\n出欠のご回答をお願いいたします。` }; } },
  { w: 2, f: (r, ts) => { const p = (a) => a[Math.floor(r() * a.length)]; const co = p(['株式会社アオバ商事', '東邦ロジテック株式会社', '株式会社サクラデザイン', '株式会社ミナトシステムズ']), nm = p(['小林', '加藤', '吉田', '松本', '井上']), tm = p(['10:30', '13:00', '15:30', '17:00']);
    let d = new Date(ts); for (let k = 1 + Math.floor(r() * 4); k > 0; k--) d = nextWorkday(d);
    const start = at(d, tm);
    return { from: `${co} ${nm}`, addr: `${nm === '小林' ? 'kobayashi' : nm === '加藤' ? 'kato' : nm === '吉田' ? 'yoshida' : nm === '松本' ? 'matsumoto' : 'inoue'}@${hash(co) % 900 + 100}.example.jp`, kind: 'org', tag: '日程調整', sub: `【日程のご相談】${dateJa(d)} ${tm}〜のお打ち合わせについて`,
      event: { title: `${co.replace(/株式会社/g, '')}様 打ち合わせ（仮）`, start, end: start + 3600000, place: p(['先方オフィス', 'オンライン（Zoom）', '弊社 会議室B（5F）']), org: `${co} ${nm}様`, members: [`${co} ${nm}様`, settings.me], tone: 7, tentative: true },
      body: `${settings.me}様\n\nいつも大変お世話になっております。${co}の${nm}でございます。\n\n先日お話しいたしました件につきまして、一度お打ち合わせのお時間をいただけますと幸いです。\n下記の日程はいかがでしょうか。\n\n候補日時　${dateJa(d)} ${tm}〜（60分程度）\n\nご都合が合わない場合は、別の候補をお知らせいただけますと幸いです。\n何卒よろしくお願い申し上げます。\n\n${co}\n${nm}` }; } },
  { w: 2, f: (r) => { const p = (a) => a[Math.floor(r() * a.length)]; const no = 10000 + Math.floor(r() * 89999), amt = (Math.floor(r() * 40) + 3) * 370, x = p(CAST);
    return { from: '経理部 中村 健太', addr: 'nakamura@' + D, kind: 'person', tag: '要対応', warn: true, sub: `【要対応】経費精算の承認依頼（EX-${no}）`,
      body: `${settings.me}さん\n\nお疲れさまです。経理部の中村です。\n下記の経費精算について、承認のお手続きをお願いいたします。\n\n申請者　${x.n}（${x.role}）\n内容　　${p(['交通費（客先訪問）', '書籍購入費', '会議費（打ち合わせ時の飲料）', '出張旅費'])}\n金額　　${amt.toLocaleString()}円\n期限　　今週金曜日\n\nワークフローシステムよりご対応ください。\nよろしくお願いいたします。` + sig('経理部', '中村 健太', 2100 + Math.floor(r() * 80)) }; } },
  { w: 2, f: (r) => { const p = (a) => a[Math.floor(r() * a.length)]; const t = p([['年末年始の休業期間について', '年末年始の休業期間は12月27日（土）〜1月4日（日）です。期間中は電話と郵便物の対応を停止します。業務の調整をお願いいたします。'], ['フロア清掃に伴う入室制限について', '今週土曜日に執務フロアの定期清掃を行います。当日は9時〜15時の間、入室できません。机上の私物は前日までに片付けをお願いいたします。'], ['健康診断の受診について', '今年度の定期健康診断が未受診の方は、今月末までに受診をお願いいたします。予約方法は社内ポータルの「健康管理」ページをご確認ください。'], ['備品の棚卸しについて', '来週、部署ごとに備品の棚卸しを行います。貸与PCとモニターの資産番号シールをご確認のうえ、所在の報告にご協力ください。']]);
    return { from: '総務部 山口 由紀', addr: 'yamaguchi@' + D, kind: 'person', tag: 'お知らせ', sub: `【ご案内】${t[0]}`, body: `社員各位\n\nお疲れさまです。総務部の山口です。\n\n${t[1]}\n\nご不明な点がございましたら、総務部までお問い合わせください。` + sig('総務部', '山口 由紀', 2010) }; } },
  { w: 1, f: () => ({ from: '人事部 研修事務局', addr: 'training@' + D, kind: 'org', tag: '要対応', warn: true, sub: '【必須】情報セキュリティ研修の受講について（期限：今月末）', body: `${settings.me}さん\n\nお疲れさまです。人事部 研修事務局です。\n\n全社員必須の情報セキュリティ研修について、受講状況が「未完了」となっております。\n期限までに、社内ポータルの「eラーニング」から受講をお願いいたします。\n\n所要時間　約30分\n受講期限　今月末\n\n※すでに受講済みの場合は、行き違いをご容赦ください。\n\n人事部 研修事務局` }) },
  { w: 2, f: (r) => { const p = (a) => a[Math.floor(r() * a.length)]; const s = p(['社内ポータル', 'VPN', 'ファイルサーバー', '勤怠システム']);
    return { from: '情報システム部 小野寺 陸', addr: 'onodera@' + D, kind: 'person', tag: 'お知らせ', sub: `【メンテナンス】${s}の定期メンテナンスのお知らせ`, body: `社員各位\n\nお疲れさまです。情報システム部の小野寺です。\n\n下記の日程で、${s}の定期メンテナンスを行います。\n\n日時　今週土曜日 22:00〜翌2:00\n影響　メンテナンス中は${s}をご利用いただけません\n\nご不便をおかけしますが、ご協力をお願いいたします。` + sig('情報システム部', '小野寺 陸', 2301) }; } },
  { w: 3, f: (r) => { const p = (a) => a[Math.floor(r() * a.length)]; const g = p(GROUPS.slice(1)), xid = p(g.members), x = CAST.find((c) => c.id === xid), doc = p(g.docs);
    return { from: x.n, addr: x.id + '@' + D, kind: 'person', tag: g.pj, sub: `【共有】${doc}を更新しました`, files: [[doc + '.pptx', (1 + r() * 4).toFixed(1) + ' MB', 'ppt']],
      body: `${settings.me}さん\n\nお疲れさまです。${x.role}の${x.s}です。\n\n${g.pj}の${doc}を更新しましたので、添付にて共有いたします。\n主な変更点は以下のとおりです。\n\n・前回のご指摘を反映\n・スケジュールを最新化\n・${p(g.work)}の項目を追加\n\nお手すきの際にご確認いただき、気になる点があればご指摘ください。\nよろしくお願いいたします。\n\n${x.n}` }; } },
  { w: 2, f: (r) => { const p = (a) => a[Math.floor(r() * a.length)]; const pj = p(PJ);
    return { from: '高橋 誠', addr: 'takahashi@' + D, kind: 'person', tag: pj, sub: `Re: ${pj}の進捗について`, body: `${settings.me}さん\n\nお疲れさまです。高橋です。\n\n共有ありがとうございます。内容確認しました。\n大きな問題はないので、このまま進めてください。\n\n1点だけ、${p(['スケジュールのバッファ', '先方への説明資料', '予算の内訳'])}について、次回の打ち合わせで補足をお願いします。\n\nよろしくお願いします。\n\n高橋` }; } },
  { w: 2, f: (r) => { const p = (a) => a[Math.floor(r() * a.length)]; const s = p(['保守サポート', 'ライセンス更新', 'システム改修']);
    return { from: '株式会社ミナトシステムズ 井上 拓也', addr: 'inoue@minato-sys.example.jp', kind: 'org', tag: '社外', sub: `【御見積】${s}のお見積りについて`, files: [[`御見積書_${s}.pdf`, '312 KB', 'pdf']],
      body: `${settings.me}様\n\nいつも大変お世話になっております。\n株式会社ミナトシステムズの井上でございます。\n\n先日ご相談いただきました${s}の件につきまして、お見積書を添付にてお送りいたします。\nご査収のほど、よろしくお願い申し上げます。\n\nご不明な点がございましたら、お気軽にお問い合わせください。\n\n――――――――――――\n株式会社ミナトシステムズ\n営業部 井上 拓也` }; } },
  { w: 0, f: (r, ts) => { const d = new Date(ts); return { from: '業界ニュースレター', addr: 'news@daily-brief.example.jp', kind: 'news', tag: 'ニュース', sub: `【${d.getMonth() + 1}/${d.getDate()}】本日の注目ニュース`, newsletter: true, body: '' }; } },
  { w: 1, f: (r) => { const p = (a) => a[Math.floor(r() * a.length)]; const t = p([['打刻漏れのお知らせ', '昨日の退勤打刻が確認できませんでした。勤怠システムから修正申請をお願いいたします。'], ['残業申請が承認されました', '提出された残業申請が承認されました。'], ['休暇申請が承認されました', '提出された有給休暇の申請が承認されました。']]);
    return { from: '勤怠管理システム', addr: 'no-reply@' + D, kind: 'sys', tag: '通知', sub: `【勤怠】${t[0]}`, body: `${settings.me}さん\n\n${t[1]}\n\n※このメールは送信専用アドレスから送信しています。` }; } },
  { w: 1, f: (r, ts) => { const d = new Date(ts); return { from: '広報部 社内報編集室', addr: 'press@' + D, kind: 'org', tag: 'お知らせ', sub: `【社内報】${d.getMonth() + 1}月号を公開しました`, body: `社員各位\n\n社内報${d.getMonth() + 1}月号を社内ポータルに公開しました。\n\n今月の内容\n・特集：新規事業プロジェクトの舞台裏\n・部署紹介：情報システム部\n・新任マネージャーインタビュー\n\nぜひご覧ください。\n\n広報部 社内報編集室` }; } },
  { w: 2, f: (r) => { const p = (a) => a[Math.floor(r() * a.length)]; const co = p(['株式会社アオバ商事', '東邦ロジテック株式会社', '株式会社サクラデザイン']), nm = p(['小林', '加藤', '吉田', '松本']);
    return { from: `${co} ${nm}`, addr: `${nm === '小林' ? 'kobayashi' : nm === '加藤' ? 'kato' : nm === '吉田' ? 'yoshida' : 'matsumoto'}@${hash(co) % 900 + 100}.example.jp`, kind: 'org', tag: '社外', sub: '本日のお打ち合わせのお礼',
      body: `${settings.me}様\n\nお世話になっております。${co}の${nm}でございます。\n\n本日はお忙しい中、お打ち合わせのお時間をいただき誠にありがとうございました。\nいただいたご要望をもとに、来週中にご提案内容を整理してお送りいたします。\n\n引き続きどうぞよろしくお願いいたします。\n\n${co}\n${nm}` }; } },
  { w: 1, f: (r) => ({ from: '経営企画部 月次レポート', addr: 'report@' + D, kind: 'org', tag: '共有', sub: '【共有】月次業績レポート（速報）', files: [['月次業績レポート_速報.xlsx', '1.1 MB', 'xls']], body: `各位\n\nお疲れさまです。経営企画部です。\n\n今月の業績レポート（速報値）を共有いたします。\n確定値は来週中に改めてお送りします。\n\n部署別の詳細は添付ファイルをご確認ください。\n\n経営企画部` }) },
];

let mails = load('mail', []), filter = 'all', cur = null;
const deleted = new Set(load('mailDeleted', []));
// その日の配信時刻：7〜23時に1時間あたり3通（日付ごとに固定）
function slots(d) { const r = rng(hash('mail' + dayKey(d))); const out = []; for (let h = 7; h < 23; h++) for (let k = 0; k < 3; k++) out.push(h * 60 + Math.floor(r() * 60)); return out.sort((a, b) => a - b); }
const NEWSLETTER = T.find((t) => t.w === 0);
function make(id, ts) {
  const r = rng(hash(id)), tot = T.reduce((a, t) => a + t.w, 0); let x = r() * tot, t = T[0];
  for (const m of T) { if ((x -= m.w) < 0) { t = m; break; } }
  if (id.endsWith('-1')) t = NEWSLETTER; // 毎朝2通目はニュースレター
  const m = { id, ts, u: true, s: false, files: [], items: [], ...t.f(r, ts) };
  if (m.event) { m.event.id = 'mail-' + id; m.event.src = 'mail'; m.event.mailId = id; }
  return m;
}
function fillNewsletter(m) {
  if (!m.newsletter || (m.items && m.items.length)) return;
  const it = cachedGenre('総合').slice(0, 5);
  m.items = it;
  m.body = it.length ? `本日の注目ニュースをお届けします。\n\n${it.map((n, i) => `${i + 1}. ${n.title}（${n.source}）`).join('\n')}\n\n記事は下の一覧から読むことができます。\n\n――――――――――――\n業界ニュースレター 編集部` : '本日の注目ニュースをお届けします。\n\n記事の一覧は、通信が回復しだい表示されます。';
}
export function deliver() {
  const now = new Date(), nm = now.getHours() * 60 + now.getMinutes(), first = !load('mailInit', 0);
  const have = new Set(mails.map((m) => m.id)), added = [];
  slots(now).forEach((t, i) => {
    if (t > nm) return; const id = dayKey(now) + '-' + i; if (have.has(id) || deleted.has(id)) return;
    const ts = new Date(now.getFullYear(), now.getMonth(), now.getDate(), Math.floor(t / 60), t % 60).getTime();
    const m = make(id, ts); fillNewsletter(m); if (m.event) addEvent(m.event); if (first && Date.now() - ts > 90 * 60000) m.u = false;
    mails.push(m); added.push(m);
  });
  if (!added.length) return;
  mails.sort((a, b) => b.ts - a.ts); mails = mails.slice(0, 200); persist(); save('mailInit', 1);
  if (!first) { const l = added[added.length - 1]; banner(senderAvatar(l.from, l.kind, 'l'), l.from, l.sub, () => openMail(l.id)); }
  render();
}
const persist = () => save('mail', mails);
function previewOf(m) {
  if (m.newsletter) return m.items && m.items.length ? m.items.map((n) => n.title).join(' / ') : '本日の注目ニュースをお届けします。';
  return m.body.split('\n').map((s) => s.trim()).filter((s) => s && !/さん$|様$|各位$|^株式会社|^お疲れさまです|^いつも|^お世話になって|でございます。$/.test(s)).slice(0, 2).join(' ');
}
export function render() {
  const qs = $('mailSearch').value.trim();
  let arr = mails.slice();
  if (filter === 'unread') arr = arr.filter((m) => m.u);
  if (filter === 'star') arr = arr.filter((m) => m.s);
  if (qs) arr = arr.filter((m) => (m.sub + m.from + m.body).includes(qs));
  let html = '', day = '';
  for (const m of arr) {
    const dl = dayLabel(m.ts);
    if (dl !== day) { html += `${day ? '</ul>' : ''}<p class="ghead">${esc(dl)}</p><ul class="group">`; day = dl; }
    html += `<li><button class="cell mail${m.u ? ' unread' : ''}" data-id="${esc(m.id)}"><span class="dot"></span><span><span class="top"><span class="from">${esc(m.from)}</span><time>${when(m.ts)}<span class="chev">${ICON.chev}</span></time></span><span class="subj"><span>${esc(m.sub)}</span>${m.files && m.files.length ? `<i class="ico">${ICON.clip}</i>` : ''}${m.s ? `<i class="ico star">${ICON.star}</i>` : ''}</span><span class="pv">${esc(previewOf(m))}</span></span></button></li>`;
  }
  $('mailList').innerHTML = arr.length ? html + '</ul>' : '<p class="empty">メールはありません</p>';
  const u = mails.filter((m) => m.u).length;
  $('mailCount').textContent = u ? `未読 ${u}件` : 'すべて既読です';
  setBadge('mail', u);
}
export function openMail(id) {
  const m = mails.find((x) => x.id === id); if (!m) return;
  fillNewsletter(m);
  if (m.u) bump('mails');
  cur = m; m.u = false; persist(); render();
  $('mailStar').style.color = m.s ? '#f5a623' : '';
  const files = (m.files || []).map((f) => `<button class="file" data-file><span class="fi ${f[2]}">${f[2].toUpperCase()}</span><span><b>${esc(f[0])}</b><small>${esc(f[1])}</small></span></button>`).join('');
  const news = (m.items || []).length ? `<div class="mnews"><p class="ghead" style="margin:0 4px 6px">記事</p><ul class="group" style="margin:0">${m.items.map((n, i) => `<li><button class="cell story" data-news="${i}"><span><b>${esc(n.title)}</b><span class="src">${esc(n.source)}</span></span>${n.img ? `<span class="thumb" style="background-image:url('${esc(n.img).replace(/'/g, '%27')}')"></span>` : ''}</button></li>`).join('')}</ul></div>` : '';
  const d = new Date(m.ts);
  $('mailBody').innerHTML = `<div class="mdoc">${m.tag ? `<span class="mtag${m.warn ? ' warn' : ''}">${esc(m.tag)}</span>` : ''}<h2>${esc(m.sub)}</h2><div class="mhead">${senderAvatar(m.from, m.kind, 'l')}<span><b>${esc(m.from)}</b><small>${esc(m.addr)}</small><small>宛先：${esc(settings.me)}　${dateJa(d)} ${hm(d)}</small></span></div><div class="mtext">${esc(m.body)}</div>${files ? `<div class="files">${files}</div>` : ''}${m.event ? `<button class="mev" data-ev="${esc(m.event.id)}">${ICON.cal}<span><b>${m.event.tentative ? 'カレンダーに仮で登録済み' : 'カレンダーに登録済み'}</b><small>${esc(evLabel(m.event))}〜・${esc(m.event.place)}</small></span><span class="chev">${ICON.chev}</span></button>` : ''}${news}${m.replied ? `<div class="replied"><b>${hm(new Date(m.replied.ts))}に返信しました</b>${esc(m.replied.text)}</div>` : ''}</div>`;
  $('mailBody').scrollTop = 0;
  openPanel('p-mail', () => { cur = null; });
}
/* ---------- 定型文での返信 ---------- */
function replyOptions(m) {
  if (m.event && m.event.tentative) return ['ご連絡ありがとうございます。ご提示の日程で問題ございません。当日はどうぞよろしくお願いいたします。', 'ご連絡ありがとうございます。あいにくその日程は都合がつかず、別の候補をいただけますと幸いです。'];
  if (m.event) return ['承知しました。参加いたします。', '承知しました。少し遅れて参加いたします。'];
  if (m.kind === 'sys' || m.newsletter) return [];
  if (m.kind === 'org') return ['ご連絡ありがとうございます。内容を確認のうえ、改めてご連絡いたします。', 'お世話になっております。承知いたしました。引き続きよろしくお願いいたします。'];
  return ['承知しました。ご連絡ありがとうございます。', '確認いたします。少々お待ちください。', 'ありがとうございます。内容、問題ありません。', '確認しました。1点だけ質問させてください。後ほどチャットで連絡します。'];
}
function openReply() {
  const m = cur; if (!m) return;
  const opts = replyOptions(m);
  if (!opts.length) { toast('このメールは送信専用です'); return; }
  $('replyTo').textContent = `宛先：${m.from}`;
  $('replyList').innerHTML = opts.map((t, i) => `<li><button class="rq" data-r="${i}">${esc(t)}</button></li>`).join('');
  $('replyList').dataset.opts = JSON.stringify(opts);
  openSheet('s-reply');
}
function sendReply(text) {
  const m = cur; if (!m) return;
  m.replied = { text, ts: Date.now() }; persist(); closeSheets(); openMail(m.id); toast('返信しました');
  if (m.event) {
    if (/別の候補|都合がつかず/.test(text)) updateEvent(m.event.id, { title: m.event.title.replace('（仮）', '') + '（調整中）' });
    else if (m.event.tentative) updateEvent(m.event.id, { tentative: false, title: m.event.title.replace('（仮）', '') });
  }
  const c = CAST.find((p) => m.from.includes(p.n));
  if (c && Math.random() < 0.6) ping(c.id, /質問/.test(text) ? 'メール見ました！質問、なんでもどうぞ。' : pick2(['メールの返信ありがとうございます！', '返信ありがとうございます。助かります！', 'ご確認ありがとうございました！']));
}
const pick2 = (a) => a[Math.floor(Math.random() * a.length)];
export function resetMail() { mails = []; deleted.clear(); save('mailDeleted', []); save('mailInit', 0); persist(); deliver(); render(); }
export function initMail() {
  deliver(); render();
  $('mailList').addEventListener('click', (e) => { const b = e.target.closest('[data-id]'); if (b) openMail(b.dataset.id); });
  $('mailSeg').addEventListener('click', (e) => { const b = e.target.closest('[data-f]'); if (!b) return; filter = b.dataset.f; for (const x of $('mailSeg').children) x.classList.toggle('on', x === b); render(); });
  $('mailSearch').addEventListener('input', render);
  $('mailReply').addEventListener('click', openReply);
  $('replyList').addEventListener('click', (e) => { const b = e.target.closest('[data-r]'); if (b) sendReply(JSON.parse($('replyList').dataset.opts)[+b.dataset.r]); });
  $('mailStar').addEventListener('click', () => { if (!cur) return; cur.s = !cur.s; persist(); $('mailStar').style.color = cur.s ? '#f5a623' : ''; render(); toast(cur.s ? 'スターを付けました' : 'スターを外しました'); });
  $('mailUnread').addEventListener('click', () => { if (!cur) return; cur.u = true; persist(); closePanel('p-mail'); render(); toast('未読にしました'); });
  $('mailDelete').addEventListener('click', () => { if (!cur) return; const id = cur.id; mails = mails.filter((x) => x.id !== id); deleted.add(id); save('mailDeleted', [...deleted].slice(-300)); persist(); closePanel('p-mail'); render(); toast('ゴミ箱に移動しました'); });
  $('mailBody').addEventListener('click', (e) => {
    if (e.target.closest('[data-file]')) { toast('添付ファイルはパソコンで開いてください'); return; }
    const ev = e.target.closest('[data-ev]'); if (ev) { focusEvent(ev.dataset.ev); return; }
    const b = e.target.closest('[data-news]'); if (b && cur) { const n = cur.items[+b.dataset.news]; if (n) openArticle(n); }
  });
  setInterval(deliver, 30000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) deliver(); });
}
