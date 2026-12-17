// 起動
import { $, load, save, settings, saveSettings, hm } from './util.js';
import { initTabs, initPanels, initSheets, initBanner, openSheet, closeSheets, toast } from './ui.js';
import { getGenre, isFresh } from './feeds.js';
import { CAST, person } from './people.js';
import { getKeyword, failLog } from './feeds.js';
import { esc } from './util.js';
import { initReader } from './reader.js';
import { initChat, renderList, talkNow, resetChat } from './chat.js';
import { initMail, render as renderMail, resetMail } from './mail.js';
import { initTasks, resetTasks } from './tasks.js';
import { initCalendar, setOpeners } from './calendar.js';
import { initCover } from './cover.js';
import { openMail } from './mail.js';
import { openConv } from './chat.js';

initCover(); initPanels(); initSheets(); initBanner(); initReader();
initCalendar(); setOpeners({ mail: openMail, chat: openConv });
initChat(); initMail(); initTasks();
initTabs();

/* メモ */
const memo = $('memo');
memo.value = load('memo', (() => { try { return JSON.parse(localStorage.getItem('tb_v1m') || '""'); } catch { return ''; } })());
memo.addEventListener('input', () => { save('memo', memo.value); $('memoSaved').textContent = `${hm(new Date())}に保存しました`; });

/* 設定 */
const sw = $('setAuto');
$('openSettings').addEventListener('click', () => {
  $('setName').value = settings.me === 'あなた' ? '' : settings.me;
  sw.setAttribute('aria-checked', String(settings.auto)); $('setIv').value = String(settings.iv);
  $('setCover').setAttribute('aria-checked', String(!!settings.coverOnReturn));
  $('setKwNotify').setAttribute('aria-checked', String(settings.kwNotify !== false));
  $('setMemo').setAttribute('aria-checked', String(settings.memoView !== false));
  $('setHideImg').setAttribute('aria-checked', String(!!settings.hideImg));
  $('setReset').textContent = 'データを初期化'; $('setReset').dataset.armed = '';
  openSheet('s-settings');
});
sw.addEventListener('click', () => { settings.auto = sw.getAttribute('aria-checked') !== 'true'; sw.setAttribute('aria-checked', String(settings.auto)); saveSettings(); });
/* 好きなキーワード */
function renderFails() {
  const a = failLog();
  $('failList').innerHTML = a.length ? a.map((x) => `<li><div class="cell" style="grid-template-columns:minmax(0,1fr) auto"><span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(x.h || x.u)}</span><small style="color:var(--ink-3)">${new Date(x.at).getMonth() + 1}/${new Date(x.at).getDate()}</small></div></li>`).join('') : '<li class="empty" style="padding:16px">ありません</li>';
}
function renderKw() {
  renderFails();
  $('kwList').innerHTML = (settings.keywords || []).map((x, i) => `<li class="kwrow"><b>${esc(x.k)}</b><small>${esc(person(x.p).n)}</small><button class="del" data-kw="${i}">削除</button></li>`).join('') || '<li class="kwrow"><small>まだありません</small></li>';
}
$('kwWho').innerHTML = CAST.map((c) => `<option value="${c.id}">${esc(c.s)}（${esc(c.beatLabel.replace('担当', ''))}）</option>`).join('');
$('kwWho').value = 'shiraishi';
$('kwList').addEventListener('click', (e) => { const b = e.target.closest('[data-kw]'); if (!b) return; settings.keywords.splice(+b.dataset.kw, 1); saveSettings(); renderKw(); });
$('kwForm').addEventListener('submit', (e) => {
  e.preventDefault(); const k = $('kwIn').value.trim(); if (!k) return;
  settings.keywords = [...(settings.keywords || []).filter((x) => x.k !== k), { k, p: $('kwWho').value }];
  saveSettings(); renderKw(); $('kwIn').value = ''; getKeyword(k).catch(() => {}); toast(`${k}を登録しました`);
});
$('openSettings').addEventListener('click', renderKw);
for (const [id, key, def] of [['setKwNotify', 'kwNotify', true], ['setMemo', 'memoView', true], ['setHideImg', 'hideImg', false]]) {
  $(id).addEventListener('click', () => { const v = !(settings[key] ?? def); settings[key] = v; $(id).setAttribute('aria-checked', String(v)); saveSettings(); });
}
$('setCover').addEventListener('click', () => { settings.coverOnReturn = !settings.coverOnReturn; $('setCover').setAttribute('aria-checked', String(settings.coverOnReturn)); saveSettings(); });
$('setName').addEventListener('change', () => { settings.me = $('setName').value.trim().replace(/^@/, '') || 'あなた'; saveSettings(); renderList(); renderMail(); });
$('setIv').addEventListener('change', () => { settings.iv = +$('setIv').value || 5; saveSettings(); });
$('setNow').addEventListener('click', () => { closeSheets(); talkNow(); });
$('setReset').addEventListener('click', (e) => {
  const b = e.currentTarget;
  if (!b.dataset.armed) { b.dataset.armed = '1'; b.textContent = 'もう一度押すと初期化します'; return; }
  resetChat(); resetMail(); resetTasks(); closeSheets(); toast('初期化しました');
});

/* よく使うジャンルを先に読み込んでおく */
setTimeout(async () => {
  const gs = [...new Set(['総合', ...CAST.map((c) => c.beat)])];
  for (const g of gs) if (!isFresh(g)) { try { await getGenre(g); } catch {} }
  for (const x of settings.keywords || []) { try { await getKeyword(x.k); } catch {} }
}, 1000);

/* オフラインでも起動できるように */
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
