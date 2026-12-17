// タスク：タップで資料を開く。左の丸で完了
import { $, esc, load, save, dateJa, dayKey, ICON } from './util.js';
import { GENRES } from './feeds.js';
import { openSheet, closeSheets, toast } from './ui.js';
import { openNews, openVideos, openClips } from './reader.js';

const DEF = [
  { n: '業界ニュースの精読', k: 'n:総合', c: '情報収集', p: 2 },
  { n: 'テック動向の調査', k: 'n:IT・テック', c: '情報収集', p: 1 },
  { n: '市場動向の確認', k: 'n:経済', c: '経営企画', p: 1 },
  { n: '研修動画の確認', k: 'yt', c: '研修', p: 3 },
  { n: '参考資料の整理', k: 'clip', c: '広報', p: 2 },
  { n: 'SNSトレンドの確認', k: 'n:SNS', c: 'マーケティング', p: 1 },
  { n: '動画施策のリサーチ', k: 'n:動画', c: 'マーケティング', p: 2 },
  { n: 'コスメ新作のチェック', k: 'n:コスメ', c: 'マーケティング', p: 2 },
  { n: 'ファッショントレンドの調査', k: 'n:ファッション', c: 'マーケティング', p: 2 },
  { n: 'タイアップ楽曲の候補探し', k: 'n:音楽', c: 'マーケティング', p: 3 },
  { n: 'CMタレント候補のリサーチ', k: 'n:女性タレント', c: '広報', p: 1 },
  { n: '販促トレンドの分析', k: 'n:エンタメ', c: 'マーケティング', p: 2 },
  { n: '競合サービスの調査', k: 'n:ゲーム', c: 'マーケティング', p: 3 },
];
let tasks = load('tasks', DEF);
// 追加したジャンル（SNS・動画）のタスクを、既存の一覧にも一度だけ足す
if (!load('tasksV2', 0)) { for (const t of DEF.filter((d) => /SNS|動画/.test(d.k))) if (!tasks.some((x) => x.k === t.k)) tasks.splice(5, 0, t); save('tasks', tasks); save('tasksV2', 1); }
if (!load('tasksV3', 0)) { for (const t of DEF.filter((d) => /コスメ|ファッション|音楽|女性タレント/.test(d.k))) if (!tasks.some((x) => x.k === t.k)) tasks.splice(7, 0, t); save('tasks', tasks); save('tasksV3', 1); }
let done = load('done', { d: '', ids: [] });
if (done.d !== dayKey()) done = { d: dayKey(), ids: [] };
let filter = 'all', editing = false, cur = -1;
const kindLabel = (k) => (k === 'yt' ? 'YouTube' : k === 'clip' ? 'SNS投稿' : String(k).slice(2));
const due = (i) => { const m = 9 * 60 + 30 + i * 45; return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`; };

export function render() {
  const html = tasks.map((t, i) => {
    const d = done.ids.includes(t.n);
    if ((filter === 'todo' && d) || (filter === 'done' && !d)) return '';
    return `<li><div class="cell task${d ? ' done' : ''}"><button class="chk" data-chk="${i}" aria-label="${esc(t.n)}を${d ? '未完了' : '完了'}にする">${ICON.check.replace('currentColor', '#fff')}</button><button class="taskbody" data-open="${i}"><span class="tt">${esc(t.n)}</span><span class="meta"><i class="pri p${t.p}"></i>${esc(t.c)}・${esc(kindLabel(t.k))}・${due(i)}まで</span></button><span class="chev">${editing ? '<span style="color:var(--accent);font-size:15px">編集</span>' : ICON.chev}</span></div></li>`;
  }).join('');
  $('taskList').innerHTML = html || '<li class="empty">該当するタスクはありません</li>';
  const left = tasks.filter((t) => !done.ids.includes(t.n)).length;
  $('taskDate').textContent = `${dateJa()}・残り${left}件`;
}
function open(i) {
  const t = tasks[i];
  if (t.k === 'yt') openVideos(t.n); else if (t.k === 'clip') openClips(t.n); else openNews(t.n, t.k.slice(2) || '総合');
}
function edit(i) {
  cur = i; const t = i < 0 ? { n: '', k: 'n:総合', c: '', p: 2 } : tasks[i];
  $('taskSheetTitle').textContent = i < 0 ? '新規タスク' : 'タスクを編集';
  $('tName').value = t.n; $('tKind').value = t.k; $('tCat').value = t.c; $('tPri').value = t.p;
  $('taskDelete').hidden = i < 0; openSheet('s-task');
}
export function initTasks() {
  $('tKind').innerHTML = GENRES.map((g) => `<option value="n:${g}">ニュース：${g}</option>`).join('') + '<option value="yt">動画</option><option value="clip">SNS投稿</option>';
  render();
  $('taskList').addEventListener('click', (e) => {
    const c = e.target.closest('[data-chk]');
    if (c) { const n = tasks[+c.dataset.chk].n; done.ids = done.ids.includes(n) ? done.ids.filter((x) => x !== n) : [...done.ids, n]; save('done', done); render(); return; }
    const o = e.target.closest('[data-open]'); if (!o) return;
    editing ? edit(+o.dataset.open) : open(+o.dataset.open);
  });
  $('taskSeg').addEventListener('click', (e) => { const b = e.target.closest('[data-f]'); if (!b) return; filter = b.dataset.f; for (const x of $('taskSeg').children) x.classList.toggle('on', x === b); render(); });
  $('taskEdit').addEventListener('click', () => { editing = !editing; $('taskEdit').textContent = editing ? '完了' : '編集'; $('taskEdit').style.fontWeight = editing ? '600' : ''; render(); });
  $('taskAdd').addEventListener('click', () => edit(-1));
  $('taskSave').addEventListener('click', () => {
    const t = { n: $('tName').value.trim() || '新しいタスク', k: $('tKind').value, c: $('tCat').value.trim() || '業務', p: +$('tPri').value };
    if (cur < 0) tasks.push(t); else tasks[cur] = t;
    save('tasks', tasks); closeSheets(); render(); toast('保存しました');
  });
  $('taskDelete').addEventListener('click', () => { tasks.splice(cur, 1); save('tasks', tasks); closeSheets(); render(); toast('削除しました'); });
}
export function resetTasks() { tasks = DEF.slice(); save('tasks', tasks); done = { d: dayKey(), ids: [] }; save('done', done); render(); }
