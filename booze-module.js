/* Drinks module for My Expenses.
   Fully separate: its own tab and its own storage. Nothing from here appears on Home, Reports or Categories. */
(() => {
  'use strict';
  const ENT_KEY = 'myExpenses.booze.v1';
  const SET_KEY = 'myExpenses.booze.settings.v1';
  const DEFAULT_PRESETS = [
    { id: 'beer', name: 'Beer', ml: 650, price: 180 },
    { id: 'peg', name: 'Whisky peg', ml: 60, price: 120 },
    { id: 'wine', name: 'Wine glass', ml: 150, price: 250 },
    { id: 'cocktail', name: 'Cocktail', ml: 200, price: 350 }
  ];

  /* ---------- storage ---------- */
  const readJSON = (k, d) => { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch { return d; } };
  const readEntries = () => { const a = readJSON(ENT_KEY, []); return Array.isArray(a) ? a.filter(e => e && e.id && e.date) : []; };
  const PEG_ML = 60; // entries saved in ml by the earlier version are shown as pegs of 60 ml
  const half = n => Math.round((Number(n) || 0) * 2) / 2;
  const OLD_SIG = DEFAULT_PRESETS.map(p => [p.id, p.name, p.ml, p.price].join('|'));
  const normList = a => (Array.isArray(a) ? a : []).map((p, i) => ({ id: p.id || 'p' + i, name: String(p.name || 'Drink'), pegs: Number(p.pegs) > 0 ? half(p.pegs) || 0.5 : (Number(p.ml) > 0 ? Math.max(0.5, half(Number(p.ml) / PEG_ML)) : 1), price: Math.max(0, Number(p.price) || 0) }));
  const readSettings = () => {
    const s = readJSON(SET_KEY, {}) || {};
    let pr = { my: [], group: [], oc: [] };
    if (Array.isArray(s.presets)) {
      // older format: one shared list. The built-in starter drinks are dropped; a list you customised is kept for each person.
      const sig = s.presets.map(p => [p.id, p.name, p.ml, p.price].join('|'));
      if (!(sig.length === OLD_SIG.length && sig.every((x, i) => x === OLD_SIG[i]))) { const l = normList(s.presets); pr = { my: l.map(x => ({ ...x })), group: l.map(x => ({ ...x })), oc: l.map(x => ({ ...x, price: 0 })) }; }
    } else if (s.presets && typeof s.presets === 'object') pr = { my: normList(s.presets.my), group: normList(s.presets.group), oc: normList(s.presets.oc) };
    return { presets: pr, weeklyLimit: Math.max(0, Math.round(Number(s.weeklyLimit) || 0)) };
  };
  let entries = readEntries();
  let settings = readSettings();
  const toast = m => { if (typeof showToast === 'function') showToast(m); };
  const undoToast = (m, fn) => { if (typeof showUndoToast === 'function') showUndoToast(m, fn); else toast(m); };
  const saveEntries = () => { try { localStorage.setItem(ENT_KEY, JSON.stringify(entries)); } catch { toast('Couldn’t save. Please make a backup and reload the app.'); } };
  const saveSettings = () => { try { localStorage.setItem(SET_KEY, JSON.stringify(settings)); } catch { toast('Couldn’t save your settings.'); } };

  /* ---------- helpers ---------- */
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = n => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(Number(n) || 0);
  const todayStr = () => typeof today === 'function' ? today() : new Date().toLocaleDateString('en-CA');
  const shift = (d, n) => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + n); return x.toLocaleDateString('en-CA'); };
  const weekStart = d => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x.toLocaleDateString('en-CA'); };
  const shortDate = d => new Date(d + 'T12:00:00').toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  const dayLabel = d => {
    const t = todayStr();
    if (d === t) return 'Today';
    if (d === shift(t, -1)) return 'Yesterday';
    return new Date(d + 'T12:00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
  };
  const pegsOf = e => e.pegs != null ? (Number(e.pegs) || 0) : Math.round((Number(e.ml) || 0) / PEG_ML * 10) / 10;
  const sumPegs = rows => rows.reduce((a, e) => a + pegsOf(e), 0);
  const pegNum = n => String(Math.round((Number(n) || 0) * 10) / 10).replace(/\.0$/, '');
  const fmtPegs = n => { const v = Math.round((Number(n) || 0) * 10) / 10; return pegNum(v) + (v === 1 ? ' peg' : ' pegs'); };
  const fmtMl = ml => {
    ml = Math.round(Number(ml) || 0);
    return ml < 1000 ? ml + ' ml' : (ml / 1000).toFixed(2).replace(/\.?0+$/, '') + ' L';
  };
  const newId = () => crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + '-' + Math.random().toString(16).slice(2);
  const sum = (list, k) => list.reduce((n, e) => n + (Number(e[k]) || 0), 0);
  const isMine = e => e.owner === 'my' || e.owner === 'oc';
  const WHO_NAME = { my: 'Me', group: 'Group', oc: 'OC' };
  const WHO_HINT = { my: 'One tap per drink', group: 'Bought for others · recorded in spending', oc: 'Free · someone else paid' };

  let viewDate = null;               // null = follow today
  const vd = () => viewDate || todayStr();
  const isPast = () => vd() !== todayStr();
  const stampFor = day => day === todayStr() ? Date.now() : new Date(day + 'T12:00:00').getTime() + entries.filter(e => e.date === day).length * 1000;
  let who = 'my';
  let histOpen = false, histFilter = 'all', histEdit = null, presetEdit = null, presetWho = 'my', presetAt = 'settings';

  /* ---------- expenses: every paid drink (Me or Group) is also an expense, category "Drinks" ---------- */
  const TXP = 'bz-';
  const txReadyNow = () => typeof txReady !== 'undefined' && txReady && typeof transactions !== 'undefined';
  const mlText = ml => ml >= 1000 ? (Math.round(ml / 100) / 10).toString().replace(/\.0$/, '') + ' L' : Math.round(ml) + ' ml';
  const txFor = e => ({ id: TXP + e.id, type: 'expense', amount: Number(e.price) || 0, category: 'Drinks', description: (e.owner === 'group' ? 'Group · ' : '') + e.name + ' · ' + fmtPegs(pegsOf(e)), date: e.date, created: Number(e.created) || Date.now(), boozeMeta: { owner: e.owner, entryId: e.id } });
  function syncOne(e) {
    const id = TXP + e.id, i = transactions.findIndex(t => t.id === id), paid = e.owner !== 'oc' && Number(e.price) > 0;
    if (!paid) { if (i >= 0) { transactions.splice(i, 1); return true; } return false; }
    const next = txFor(e);
    if (i < 0) { transactions.push(next); return true; }
    next.category = transactions[i].category || next.category;
    if (JSON.stringify(transactions[i]) !== JSON.stringify(next)) { transactions[i] = next; return true; }
    return false;
  }
  function syncAndSave(list) { if (!txReadyNow()) return; let ch = false; list.forEach(e => { if (syncOne(e)) ch = true; }); if (ch) save(); }
  function dropTx(e) { if (!txReadyNow()) return; const n = transactions.length; transactions = transactions.filter(t => t.id !== TXP + e.id); if (transactions.length !== n) save(); }
  function reconcile() {
    if (!txReadyNow()) return;
    let ch = false; const ids = new Set(entries.map(e => TXP + e.id));
    entries.forEach(e => { if (syncOne(e)) ch = true; });
    const n = transactions.length;
    transactions = transactions.filter(t => !(typeof t.id === 'string' && t.id.startsWith(TXP)) || ids.has(t.id));
    if (transactions.length !== n) ch = true;
    if (ch) save();
  }

  /* ---------- actions ---------- */
  function addDrink(presetId) {
    const p = (settings.presets[who] || []).find(x => x.id === presetId); if (!p) return;
    const day = vd();
    const rec = { id: newId(), date: day, created: stampFor(day), owner: who, name: p.name, pegs: p.pegs, price: who === 'oc' ? 0 : p.price, ...(isPast() ? { backfilled: true } : {}) };
    entries.push(rec);
    saveEntries(); syncAndSave([rec]); renderMain();
    toast(`${p.name} added${who === 'group' ? ' to Group' : who === 'oc' ? ' to OC' : ''}${isPast() ? ' · ' + dayLabel(day) : ''}.`);
  }
  function removeEntry(id) {
    const rec = entries.find(e => e.id === id); if (!rec) return;
    entries = entries.filter(e => e.id !== id); histEdit = null; saveEntries(); dropTx(rec); renderMain();
    undoToast('Drink deleted.', () => { if (!entries.some(e => e.id === rec.id)) { entries.push(rec); saveEntries(); syncAndSave([rec]); renderMain(); } });
  }
  function undoLast() {
    const last = entries.filter(e => e.date === vd()).sort((a, b) => Number(b.created || 0) - Number(a.created || 0))[0];
    if (!last) return toast('No drinks to undo on ' + dayLabel(vd()).toLowerCase() + '.');
    removeEntry(last.id);
  }
  /* ---------- views ---------- */
  function weekHTML() {
    const t = todayStr(), ws = weekStart(t), we = shift(ws, 6), L = settings.weeklyLimit;
    const w = entries.filter(e => e.date >= ws && e.date <= we), mine = w.filter(isMine);
    const n = mine.length, over = L > 0 && n > L, left = L - n, spent = sum(w, 'price'), pg = sumPegs(mine);
    const status = L > 0 ? (over ? (n - L) + ' over' : left === 0 ? 'Limit reached' : left + ' left') : 'No limit set';
    const bar = L > 0 ? `<div class="bz-bar${over ? ' over' : ''}"><i style="width:${Math.min(100, Math.round(n / L * 100))}%"></i></div>` : '';
    return `<div class="bz-strip"><b>This week</b><span><b>${n}</b>${L > 0 ? ' of ' + L : ''} drink${n === 1 ? '' : 's'}</span></div>${bar}
      <div class="bz-strip-sub${over ? ' over' : ''}"><span>${status}</span><span>${fmtPegs(pg)} · ${money(spent)}</span></div>`;
  }
  function todayHTML() {
    const d = vd(), t = todayStr();
    const rows = entries.filter(e => e.date === d).sort((a, b) => Number(b.created || 0) - Number(a.created || 0));
    const mine = rows.filter(isMine), spent = sum(rows, 'price');
    const head = `<div class="bz-head"><div><label class="bz-daylabel"><span>${esc(dayLabel(d))}</span><span class="bz-caret" aria-hidden="true">▼</span><input type="date" id="bzPick" value="${d}" max="${t}" aria-label="Choose a date"></label>${d !== t ? '<button type="button" class="bz-back" id="bzBack">Back to today</button>' : ''}</div><div class="bz-nav"><button type="button" id="bzPrev" aria-label="Previous day">‹</button><button type="button" id="bzNext" aria-label="Next day"${d >= t ? ' disabled' : ''}>›</button></div></div>`;
    const summary = rows.length ? `${mine.length} drink${mine.length === 1 ? '' : 's'} · ${fmtPegs(sumPegs(mine))} · ${money(spent)} spent` : 'Nothing logged yet';
    const list = rows.length ? rows.map(e => `<div class="bz-erow"><span>${esc(e.name)} · ${fmtPegs(pegsOf(e))}${e.owner === 'my' ? '' : `<i class="bz-who">${WHO_NAME[e.owner]}</i>`}</span><b>${e.owner === 'oc' ? 'Free' : money(e.price)}</b></div>`).join('') : '';
    return `${head}<div class="bz-sumline"><span>${summary}</span>${rows.length ? '<button type="button" class="bz-undo" id="bzUndo">Undo last</button>' : ''}</div>${list}`;
  }
  function quickHTML() {
    const past = isPast();
    const list = settings.presets[who] || [];
    const btns = list.map(p => `<button type="button" class="bz-q" data-add="${esc(p.id)}"><b>${esc(p.name)}</b><span>${fmtPegs(p.pegs)} · ${who === 'oc' ? 'free' : money(p.price)}</span></button>`).join('');
    const editor = presetEdit === 'new' && presetAt === 'quick' && presetWho === who ? presetEditHTML({ id: 'new', name: '', pegs: 1, price: 0 }, true, who) : '';
    const emptyMsg = !list.length && !editor ? `<div class="bz-line" style="margin:0 0 10px">No drinks added for ${WHO_NAME[who]} yet. Add the ones you want, then tap them to log a drink.</div>` : '';
    return `<div class="sectionhead"><h2>Quick add</h2><span class="subtle" id="bzAddTo" style="${past ? 'color:var(--theme);font-weight:650' : ''}">${past ? 'Adding to ' + esc(dayLabel(vd())) : WHO_HINT[who]}</span></div>
      <div class="bz-seg" id="bzWho">${['my', 'group', 'oc'].map(o => `<button type="button" data-who="${o}" class="${who === o ? 'on' : ''}">${WHO_NAME[o]}</button>`).join('')}</div>
      ${editor}${emptyMsg}<div class="bz-qgrid">${btns}<button type="button" class="bz-q ghost" data-act="padd" data-who="${who}" data-at="quick"><b>＋ Add drink</b></button></div>`;
  }
  const PEN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>';
  function presetEditHTML(p, isNew, w) {
    w = w || presetWho;
    return `<div class="bz-edit" data-pid="${esc(p.id)}"><div class="field"><label>Drink name</label><input data-f="name" maxlength="30" value="${esc(p.name)}" placeholder="e.g. Beer"></div><div class="row"><div class="field"><label>Pegs per serving</label><input data-f="pegs" type="number" min="0.5" step="0.5" inputmode="decimal" value="${p.pegs || ''}" placeholder="1"></div><div class="field"${w === 'oc' ? ' style="display:none"' : ''}><label>Price (₹)</label><input data-f="price" type="number" min="0" step="0.01" inputmode="decimal" value="${p.price || ''}"></div></div><div class="bz-actions"><p class="bz-line" style="margin:0 0 10px">A peg is one measure of spirits. For beer or wine, enter how many pegs you count one serving as.</p><button type="button" class="primary" data-act="psave">Save</button><button type="button" class="secondary" data-act="pcancel">Cancel</button></div>${!isNew ? '<button type="button" class="bz-del" data-act="pdel">Delete this drink</button>' : ''}</div>`;
  }
  function settingsHTML() {
    const sec = (w, title) => {
      const list = settings.presets[w] || [];
      const rows = list.map(p => p.id === presetEdit && presetWho === w && presetAt === 'settings' ? presetEditHTML(p, false, w) : `<div class="bz-prow"><div><b>${esc(p.name)}</b><span>${fmtPegs(p.pegs)}${w === 'oc' ? '' : ' · ' + money(p.price)}</span></div><button type="button" class="bz-pen" data-act="pedit" data-pid="${esc(p.id)}" data-who="${w}" aria-label="Edit ${esc(p.name)}">${PEN}</button></div>`).join('');
      const adding = presetEdit === 'new' && presetWho === w && presetAt === 'settings' ? presetEditHTML({ id: 'new', name: '', pegs: 1, price: 0 }, true, w) : '';
      return `<div class="bz-cardhead" style="margin-top:14px"><h3>${title}</h3><button type="button" class="secondary bz-small" data-act="padd" data-who="${w}" data-at="settings">＋ Add</button></div>${adding}<div class="bz-plist">${rows || '<div class="bz-line">Nothing added yet.</div>'}</div>`;
    };
    return `<div class="bz-cardhead"><h3>Weekly limit</h3></div>
      <div class="field"><label for="bzLimit">Drinks per week (0 for none)</label><input id="bzLimit" type="number" min="0" step="1" inputmode="numeric" value="${settings.weeklyLimit || ''}" placeholder="0"></div>
      ${sec('my', 'My drinks')}${sec('group', 'Group drinks')}${sec('oc', 'OC drinks')}`;
  }
  function historyHTML() {
    const all = entries.slice().sort((a, b) => b.date.localeCompare(a.date) || Number(b.created || 0) - Number(a.created || 0));
    const rows = all.filter(e => histFilter === 'all' || e.owner === histFilter);
    const opt = (v, l) => `<option value="${v}"${histFilter === v ? ' selected' : ''}>${l}</option>`;
    const row = e => e.id === histEdit ? editHTML(e) : `<div class="bz-hrow"><div class="bz-hinfo"><b>${esc(WHO_NAME[e.owner] || 'Me')} · ${esc(e.name)}</b><span>${dayLabel(e.date)} · ${e.created && !e.backfilled ? new Date(Number(e.created)).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' }) : 'Added later'} · ${fmtPegs(pegsOf(e))}</span><div class="bz-hbtns"><button type="button" class="editbtn" data-act="hedit" data-id="${esc(e.id)}">Edit</button><button type="button" class="danger" data-act="hdel" data-id="${esc(e.id)}">Delete</button></div></div><div class="bz-hamt">${e.owner === 'oc' ? 'Free' : money(e.price)}</div></div>`;
    return `<div class="field"><label for="bzFilter">Show entries</label><select id="bzFilter">${opt('all', 'All')}${opt('my', 'My entries')}${opt('group', 'Group entries')}${opt('oc', 'OC entries')}</select></div>${rows.length ? rows.map(row).join('') : '<div class="empty">No drinks recorded yet.</div>'}`;
  }
  function editHTML(e) {
    const opt = (v, l) => `<option value="${v}"${e.owner === v ? ' selected' : ''}>${l}</option>`;
    return `<div class="bz-edit" data-id="${esc(e.id)}"><div class="row"><div class="field"><label>Date</label><input type="date" data-f="date" value="${esc(e.date)}" max="${todayStr()}"></div><div class="field"><label>Who</label><select data-f="who">${opt('my', 'Me')}${opt('group', 'Group')}${opt('oc', 'OC (free)')}</select></div></div><div class="field"><label>Drink</label><input data-f="name" maxlength="30" value="${esc(e.name)}"></div><div class="row"><div class="field"><label>Pegs</label><input data-f="pegs" type="number" min="0.5" step="0.5" inputmode="decimal" value="${pegsOf(e) || ''}"></div><div class="field" data-w="price" style="${e.owner === 'oc' ? 'display:none' : ''}"><label>Amount paid (₹)</label><input data-f="price" type="number" min="0" step="0.01" inputmode="decimal" value="${e.price || ''}"></div></div><div class="bz-actions"><button type="button" class="primary" data-act="hsave">Save</button><button type="button" class="secondary" data-act="hcancel">Cancel</button></div></div>`;
  }

  function renderMain(opts = {}) {
    const root = document.getElementById('boozeModule'); if (!root) return;
    root.querySelector('#bzWeek').innerHTML = weekHTML();
    root.querySelector('#bzToday').innerHTML = todayHTML();
    root.querySelector('#bzQuick').innerHTML = quickHTML();
    root.querySelector('#bzHistBtn').textContent = histOpen ? 'Hide drink history' : 'View drink history';
    if (!(opts.keepHist && histEdit)) root.querySelector('#bzHistory').innerHTML = histOpen ? historyHTML() : '';
  }
  function renderSettings() {
    const el = document.getElementById('bzSettings'); if (el) el.innerHTML = settingsHTML();
  }
  function render() { renderMain(); renderSettings(); }

  /* ---------- editing ---------- */
  function savePreset(box) {
    const g = n => box.querySelector('[data-f="' + n + '"]').value, id = box.dataset.pid, w = presetWho;
    const name = g('name').trim(), pegs = half(Number(g('pegs')) || 0), price = w === 'oc' ? 0 : Math.round((Number(g('price')) || 0) * 100) / 100;
    if (!name) return toast('Enter a name for the drink.');
    if (!(pegs > 0)) return toast('Enter how many pegs one serving is.');
    const list = settings.presets[w] = settings.presets[w] || [];
    if (id === 'new') list.push({ id: newId(), name, pegs, price });
    else { const p = list.find(x => x.id === id); if (p) { p.name = name; p.pegs = pegs; delete p.ml; p.price = price; } }
    presetEdit = null; saveSettings(); render(); toast('Drink saved.');
  }
  function deletePreset(id) {
    const w = presetWho, list = settings.presets[w] || [], idx = list.findIndex(x => x.id === id); if (idx < 0) return;
    const p = list[idx];
    settings.presets[w] = list.filter(x => x.id !== id); presetEdit = null; saveSettings(); render();
    undoToast(p.name + ' removed. Past entries are kept.', () => { const l = settings.presets[w] = settings.presets[w] || []; l.splice(Math.min(idx, l.length), 0, p); saveSettings(); render(); });
  }
  function saveEdit(box) {
    const g = n => box.querySelector('[data-f="' + n + '"]').value, id = box.dataset.id, e = entries.find(x => x.id === id); if (!e) return;
    const date = g('date'), owner = g('who'), name = g('name').trim(), pegs = half(Number(g('pegs')) || 0), price = Math.round((Number(g('price')) || 0) * 100) / 100;
    if (!date || date > todayStr()) return toast('Choose a date that is not in the future.');
    if (!name) return toast('Enter the drink name.');
    if (!(pegs > 0)) return toast('Enter how many pegs.');
    if (owner !== 'oc' && !(price >= 0)) return toast('Enter the amount paid.');
    const changed = date !== e.date;
    e.created = changed ? new Date(date + 'T12:00:00').getTime() + entries.filter(x => x.date === date).length * 1000 : e.created;
    if (changed || e.backfilled) e.backfilled = true;
    e.date = date; e.owner = owner; e.name = name; e.pegs = pegs; delete e.ml; e.price = owner === 'oc' ? 0 : price;
    histEdit = null; saveEntries(); syncAndSave([e]); renderMain(); toast('Entry updated.');
  }

  /* ---------- events ---------- */
  function wire(root) {
    root.addEventListener('click', ev => {
      const t = ev.target;
      const add = t.closest('[data-add]'); if (add) return addDrink(add.dataset.add);
      const w = t.closest('#bzWho button[data-who]'); if (w) { who = w.dataset.who; return renderMain(); }
      if (t.closest('#bzUndo')) return undoLast();
      if (t.closest('#bzPrev')) { viewDate = shift(vd(), -1); return renderMain(); }
      if (t.closest('#bzNext')) { const n = shift(vd(), 1); viewDate = n >= todayStr() ? null : n; return renderMain(); }
      if (t.closest('#bzBack')) { viewDate = null; return renderMain(); }
      if (t.closest('#bzHistBtn')) { histOpen = !histOpen; histEdit = null; return renderMain(); }
      const b = t.closest('[data-act]'); if (!b) return;
      const a = b.dataset.act, box = b.closest('.bz-edit');
      if (a === 'padd') { presetEdit = 'new'; presetWho = b.dataset.who || who; presetAt = b.dataset.at || 'settings'; render(); const f = document.querySelector('.bz-edit[data-pid="new"] [data-f="name"]'); if (f) f.focus(); return; }
      if (a === 'pedit') { presetEdit = b.dataset.pid; presetWho = b.dataset.who || 'my'; presetAt = 'settings'; return render(); }
      if (a === 'pcancel') { presetEdit = null; return render(); }
      if (a === 'psave') return savePreset(box);
      if (a === 'pdel') return deletePreset(box.dataset.pid);
      if (a === 'hedit') { histEdit = b.dataset.id; return renderMain(); }
      if (a === 'hcancel') { histEdit = null; return renderMain(); }
      if (a === 'hsave') return saveEdit(box);
      if (a === 'hdel') return removeEntry(b.dataset.id);
    });
    root.addEventListener('change', ev => {
      const t = ev.target;
      if (t.id === 'bzPick') { const v = t.value; if (v) { viewDate = v >= todayStr() ? null : v; renderMain(); } return; }
      if (t.id === 'bzLimit') { settings.weeklyLimit = Math.max(0, Math.round(Number(t.value) || 0)); saveSettings(); render(); toast(settings.weeklyLimit ? 'Weekly limit saved.' : 'Weekly limit removed.'); return; }
      if (t.id === 'bzFilter') { histFilter = t.value; renderMain(); return; }
      const box = t.closest('.bz-edit[data-id]');
      if (box && t.dataset.f === 'who') box.querySelector('[data-w="price"]').style.display = t.value === 'oc' ? 'none' : '';
    });
  }

  /* ---------- build the tab ---------- */
  function ensureUI() {
    if (document.getElementById('boozeModule')) return;
    const nav = document.querySelector('nav'), main = document.querySelector('main');
    if (!nav || !main) return;
    const button = document.createElement('button');
    button.type = 'button'; button.dataset.view = 'booze'; button.textContent = 'Drinks'; button.setAttribute('aria-label', 'Drinks');
    button.addEventListener('click', () => showView('booze'));
    const chaiBtn = nav.querySelector('button[data-view="chai"]');
    nav.insertBefore(button, chaiBtn ? chaiBtn.nextSibling : (nav.children[1] || null));
    const style = document.createElement('style'); style.id = 'boozeModuleStyle';
    style.textContent = `
#boozeModule .bz-card{background:#fff;border:1px solid var(--line);border-radius:18px;padding:14px 16px;margin-bottom:14px}
.bz-top{display:flex;justify-content:space-between;font-size:13px;color:var(--muted)}
.bz-big{font-size:38px;font-weight:650;line-height:1.15;margin:4px 0 8px;color:var(--ink);font-variant-numeric:tabular-nums}.bz-big em{font-style:normal;font-size:22px;font-weight:400;color:var(--muted)}.bz-big small{font-size:14px;font-weight:400;color:var(--muted)}
.bz-bar{height:6px;border-radius:3px;background:var(--line);overflow:hidden}.bz-bar i{display:block;height:100%;border-radius:3px;background:var(--theme)}.bz-bar.over i{background:#c77d0a}
.bz-note{font-size:14px;font-weight:600;color:var(--ink);margin:8px 0 6px}.bz-note.over{color:#a66300}
.bz-line{font-size:13px;color:var(--muted);margin-top:4px;line-height:1.4}
.bz-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px}
.bz-daylabel{position:relative;display:inline-flex;align-items:center;gap:6px;font-size:16px;font-weight:650;cursor:pointer}.bz-daylabel input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer;border:0;padding:0;font-size:16px}.bz-caret{font-size:11px;color:var(--muted)}
.bz-back{all:unset;font-size:12px;font-weight:600;color:var(--theme);cursor:pointer;margin-left:10px;text-decoration:underline}
.bz-nav{display:flex;gap:6px}.bz-nav button{all:unset;box-sizing:border-box;width:34px;height:34px;border-radius:50%;background:var(--theme-soft);color:var(--theme);display:flex;align-items:center;justify-content:center;font-size:20px;font-weight:700;cursor:pointer}.bz-nav button:disabled{opacity:.3;cursor:default}.bz-nav button:focus-visible,.bz-back:focus-visible{outline:2px solid var(--theme);outline-offset:2px}
.bz-grid{display:grid;grid-template-columns:54px 1fr 1.2fr 1.2fr;align-items:stretch;border-top:1px solid var(--line);padding-top:4px}
.bz-grid>*{display:flex;align-items:center;justify-content:flex-end;padding:8px 0;border-bottom:1px solid var(--line);text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}
.bz-grid>small{font-size:11px;font-weight:600;letter-spacing:.06em;color:var(--muted);border-bottom:0;padding-bottom:2px}
.bz-grid>span:not(.who){border-bottom:0}.bz-grid>.who{justify-content:flex-start;text-align:left;font-size:14px;font-weight:600;color:var(--ink)}
.bz-grid>strong{font-size:17px;font-weight:600;color:var(--ink)}.bz-grid>strong.zero{color:var(--muted);font-weight:500}
.bz-foot{margin-top:10px;font-size:13px;color:var(--muted)}
.bz-seg{display:flex;gap:4px;background:var(--theme-soft);border-radius:14px;padding:4px;margin:6px 0 12px}.bz-seg button{all:unset;box-sizing:border-box;flex:1;text-align:center;padding:9px 6px;border-radius:10px;font-size:14px;font-weight:600;color:var(--muted);cursor:pointer}.bz-seg button.on{background:#fff;color:var(--theme);box-shadow:0 1px 3px rgba(0,0,0,.08)}.bz-seg button:focus-visible{outline:2px solid var(--theme);outline-offset:2px}
.bz-qgrid{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:16px}
.bz-q{all:unset;box-sizing:border-box;text-align:center;padding:12px 8px;border-radius:14px;border:1.5px solid var(--theme);color:var(--theme);background:#fff;cursor:pointer;display:flex;flex-direction:column;justify-content:center;min-height:62px}.bz-q b{display:block;font-size:16px}.bz-q span{display:block;font-size:12px;opacity:.85;margin-top:2px}.bz-q.ghost{border-color:var(--line);color:var(--muted)}.bz-q:focus-visible{outline:2px solid var(--theme);outline-offset:2px}
.bz-cardhead{display:flex;justify-content:space-between;align-items:center;margin-bottom:10px}.bz-cardhead h3{margin:0;font-size:17px}.bz-small{width:auto!important;margin:0!important;padding:7px 12px!important;font-size:13px}
.bz-prow{display:flex;align-items:center;justify-content:space-between;padding:10px 0;border-top:1px solid var(--line)}.bz-prow b{display:block;font-weight:600}.bz-prow span{font-size:13px;color:var(--muted)}
.bz-pen{all:unset;box-sizing:border-box;width:40px;height:36px;display:flex;align-items:center;justify-content:center;cursor:pointer;color:var(--muted)}.bz-pen svg{width:18px;height:18px}
.bz-edit{padding:12px 0;border-top:1px solid var(--line)}.bz-edit .field{margin-bottom:8px}
.bz-actions{display:flex;gap:8px;margin-top:10px}.bz-actions button{flex:1;padding:9px 16px;border:1.5px solid var(--theme);box-sizing:border-box}
.bz-del{all:unset;display:block;margin-top:14px;color:var(--red);font-weight:600;font-size:14px;cursor:pointer}
.bz-hrow{display:flex;gap:10px;padding:12px 0;border-top:1px solid var(--line)}.bz-hinfo{flex:1;min-width:0}.bz-hinfo b{display:block;font-weight:600}.bz-hinfo span{display:block;font-size:13px;color:var(--muted);margin-top:2px}.bz-hamt{font-weight:600;white-space:nowrap}.bz-hbtns{display:flex;gap:6px;margin-top:8px}.bz-hbtns button{padding:8px 10px;font-size:12px;border-radius:9px}
.bz-tiles{display:grid;grid-template-columns:1fr 1fr;border-top:1px solid var(--line);margin-top:10px;padding-top:12px}.bz-tile{min-width:0;padding:0 12px 0 0}.bz-tile+.bz-tile{padding:0 0 0 14px;border-left:1px solid var(--line)}.bz-tile small{display:block;font-size:14px;color:var(--muted)}.bz-num{display:flex;align-items:baseline;gap:4px;margin:2px 0 4px}.bz-num b{font-size:32px;font-weight:650;line-height:1.15;color:var(--ink);font-variant-numeric:tabular-nums}.bz-num em{font-style:normal;font-size:20px;color:var(--muted)}.bz-sub{display:block;font-size:13px;color:var(--muted)}.bz-sub b{color:var(--ink);font-weight:650}.bz-tile.over .bz-sub b{color:#a66300}.bz-tile .bz-bar{margin:4px 0 6px}
.bz-slim{padding:12px 16px}.bz-strip{display:flex;justify-content:space-between;align-items:baseline;font-size:15px;color:var(--ink);margin-bottom:8px}.bz-strip>b{font-weight:650}.bz-strip span b{font-size:20px;font-weight:650;font-variant-numeric:tabular-nums}.bz-strip-sub{display:flex;justify-content:space-between;gap:10px;font-size:13px;color:var(--muted);margin-top:7px}.bz-strip-sub span:first-child{font-weight:650;color:var(--ink)}.bz-strip-sub.over span:first-child{color:#a66300}
.bz-sumline{display:flex;justify-content:space-between;align-items:center;gap:10px;font-size:13px;color:var(--muted);padding:8px 0 8px;border-top:1px solid var(--line)}.bz-undo{all:unset;color:var(--theme);font-weight:600;font-size:13px;cursor:pointer;white-space:nowrap}.bz-undo:focus-visible{outline:2px solid var(--theme);outline-offset:2px}
.bz-erow{display:flex;justify-content:space-between;align-items:baseline;gap:10px;padding:10px 0;border-top:1px solid var(--line);font-size:15px;color:var(--ink)}.bz-erow b{font-variant-numeric:tabular-nums;white-space:nowrap;font-weight:600}.bz-who{font-style:normal;font-size:11px;font-weight:600;background:var(--theme-soft);color:var(--theme);padding:2px 8px;border-radius:999px;margin-left:8px}


`;
    document.head.appendChild(style);
    const section = document.createElement('section'); section.className = 'view'; section.id = 'booze';
    section.innerHTML = `<div id="boozeModule">
      <div class="sectionhead"><h2>Drinks</h2><span class="subtle">Spending is added to your expenses</span></div>
      <div class="bz-card bz-slim" id="bzWeek"></div>
      <div id="bzQuick"></div>
      <div class="bz-card" id="bzToday" style="margin-top:14px"></div>
      <div class="bz-card" id="bzSettings"></div>
      <button type="button" class="secondary" id="bzHistBtn" style="width:100%">View drink history</button>
      <div id="bzHistory" style="margin-top:12px"></div>
    </div>`;
    main.appendChild(section);
    wire(section.querySelector('#boozeModule'));
    render();
  }

  /* ---------- refresh hooks ---------- */
  function reload() { entries = readEntries(); settings = readSettings(); renderMain({ keepHist: true }); if (presetEdit === null && !(document.activeElement && document.activeElement.id === 'bzLimit')) renderSettings(); }
  window.reloadBooze = () => { reload(); reconcile(); };
  window.reconcileBooze = reconcile;
  document.addEventListener('click', e => { if (e.target.closest('nav button[data-view="booze"]')) requestAnimationFrame(reload); });
  window.addEventListener('pageshow', reload);
  window.addEventListener('focus', reload);
  window.addEventListener('storage', e => { if (e.key === ENT_KEY || e.key === SET_KEY) reload(); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', ensureUI); else ensureUI();
})();
