/* Chai & Cigarettes module for My Expenses.
   Uses the existing My Expenses transaction store. Do not change KEY. */
(() => {
  'use strict';
  const CATEGORY = 'Tea & Cigarettes';
  const SETTINGS_KEY = 'myExpenses.chai.settings.v1';
  const META_KEY = 'chaiMeta';
  const defaults = { brands: [], activeBrandId: '', halfTea: 0, fullTea: 0, baseline: 0, target: 0, targetDate: '', minGap: 0 };
  const readSettings = () => {
    try {
      const raw = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
      const s = { ...defaults, ...raw };
      if (!Array.isArray(s.brands) || !s.brands.length) {
        const oldName = raw.brand || 'Cigarette';
        const oldPrice = Number(raw.packPrice || 0), oldSize = Number(raw.packSize || 20);
        s.brands = [{ id: 'legacy-default', name: oldName, price: oldSize > 0 ? oldPrice / oldSize : 0 }];
      } else s.brands = s.brands.map((b, i) => ({ id: b.id || `brand-${i}`, name: b.name || 'Cigarette', price: Number(b.price ?? (Number(b.packSize) > 0 ? Number(b.packPrice || 0) / Number(b.packSize) : 0)) }));
      if (!s.activeBrandId || !s.brands.some(b => b.id === s.activeBrandId)) s.activeBrandId = s.brands[0].id;
      return s;
    } catch { return { ...defaults, brands: [{ id: 'legacy-default', name: 'Cigarette', price: 0 }], activeBrandId: 'legacy-default' }; }
  };
  let settings = readSettings();
  const activeBrand = () => settings.brands.find(b => b.id === settings.activeBrandId) || settings.brands[0];
  const money = n => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(Number(n) || 0);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const dateToday = () => typeof today === 'function' ? today() : new Date().toLocaleDateString('en-CA');
  const entries = () => transactions.filter(t => t.category === CATEGORY && t.chaiMeta);
  const meta = t => t.chaiMeta || {};
  const sum = list => list.reduce((n,t) => n + Number(t.amount || 0), 0);
  const count = (list, kind, owner) => list.filter(t => meta(t).kind === kind && meta(t).owner === owner).length;
  let viewDate = null; // null = follow today
  const vd = () => viewDate || dateToday();
  const shiftDay = (d, n) => { const x = new Date(d + 'T12:00:00'); x.setDate(x.getDate() + n); return x.toLocaleDateString('en-CA'); };
  const isPast = () => vd() !== dateToday();
  // created timestamp for an entry on the viewed day: real time for today, noon + order for earlier days
  const stampFor = day => day === dateToday() ? Date.now() : new Date(day + 'T12:00:00').getTime() + (entries().filter(t => t.date === day).length + ocList.filter(o => o.date === day).length) * 1000;
  const dayLabelText = d => { const t = dateToday(); if (d === t) return 'Today'; if (d === shiftDay(t, -1)) return 'Yesterday'; return new Date(d + 'T12:00:00').toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }); };
  const OC_KEY = 'myExpenses.chai.oc.v1';
  const readOC = () => { try { const a = JSON.parse(localStorage.getItem(OC_KEY) || '[]'); return Array.isArray(a) ? a : []; } catch { return []; } };
  let ocList = readOC();
  const saveOC = () => localStorage.setItem(OC_KEY, JSON.stringify(ocList));
  const ocCount = (kind, from, to) => ocList.filter(o => o.kind === kind && o.date >= from && o.date <= (to || from)).length;
  const ocBlock = (from, to) => `<h3>OC (free)</h3><table class="chai-table"><tr><td>Cigarettes</td><td>${ocCount('cigarette', from, to)}</td></tr><tr><th>Chai</th><th>${ocCount('tea', from, to)}</th></tr></table>`;
  const persistSettings = () => localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  const monthTitle = m => { const [y,mo] = m.split('-').map(Number); return new Intl.DateTimeFormat('en-IN',{month:'long',year:'numeric'}).format(new Date(y,mo-1,1)); };
  const dayLabel = d => new Date(d+'T12:00:00').toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'});

  function ensureUI() {
    if (document.getElementById('chaiModule')) return;
    const nav = document.querySelector('nav');
    const button = document.createElement('button'); button.type='button'; button.dataset.view='chai'; button.textContent='Chai'; button.setAttribute('aria-label','Chai & Cigarettes');
    button.addEventListener('click', () => showView('chai')); nav.insertBefore(button, nav.children[1] || null);
    const style=document.createElement('style'); style.id='chaiModuleStyle'; style.textContent=`nav{display:flex;justify-content:space-between;gap:2px}nav button{flex:1 1 0;min-width:0;padding:9px 2px;font-size:12px}.chai-panel{margin:14px 0}.chai-spend{background:var(--theme-soft);border:1px solid var(--theme-mid);border-radius:18px;padding:17px}.chai-total{font-size:32px;font-weight:500;margin:5px 0 12px}.chai-split{display:grid;grid-template-columns:1fr 1fr;gap:8px}.chai-split>div{background:#fff;border:1px solid var(--line);border-radius:12px;padding:10px}.chai-split small{display:block;color:var(--muted);margin-bottom:5px}.chai-split strong{font-size:18px}.chai-table{width:100%;border-collapse:collapse;font-size:13px}.chai-table td,.chai-table th{padding:9px 5px;border-bottom:1px solid var(--line);text-align:left}.chai-table td:last-child,.chai-table th:last-child{text-align:right}.chai-hidden{display:none!important}.chai-mini{font-size:12px;color:var(--muted)}.chai-report-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}.chai-report-grid .insight{min-width:0}.chai-controls{display:flex;gap:8px;flex-wrap:wrap}.chai-controls>*{flex:1;min-width:110px}.chai-section-title{font-size:17px;font-weight:650;margin:22px 2px 10px}.chai-brand-actions{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:12px}.chai-brand-actions button{width:100%;margin:0}#chaiSaveTea{width:100%;margin-top:4px}.chai-today{background:#fff;border:1px solid var(--line);border-radius:18px;padding:14px 16px;margin:14px 0}.chai-today-title{font-size:16px;font-weight:650;margin-bottom:8px}.chai-today-grid{display:grid;grid-template-columns:62px 1fr 1fr;align-items:stretch;text-align:center}.chai-today-grid>small{color:var(--muted);font-size:11px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;padding-bottom:6px}.chai-today-grid>.chai-who{display:flex;align-items:center;text-align:left;font-weight:600;font-size:14px;padding:9px 0;border-top:1px solid var(--line)}.chai-today-grid>.chai-num{display:flex;align-items:center;justify-content:center;font-size:26px;font-weight:650;line-height:1;padding:9px 0;border-top:1px solid var(--line);font-variant-numeric:tabular-nums}.chai-today-grid>.chai-num.zero{color:var(--muted)!important;font-weight:500}.chai-today-grid>.chai-num:nth-of-type(odd){color:var(--theme)}.chai-sp{display:grid;grid-template-columns:auto 1fr 1fr;column-gap:0;background:#fff;border:1px solid var(--line);border-radius:14px;padding:6px 14px}.chai-sp>*{padding:9px 0;border-top:1px solid var(--line);font-size:15px;font-variant-numeric:tabular-nums;white-space:nowrap}.chai-sp>:nth-child(-n+3){border-top:0;padding-bottom:4px}.chai-sp>small{color:var(--muted);font-size:13px;font-weight:600}.chai-sp>:nth-child(3n+2),.chai-sp>:nth-child(3n){text-align:right}.chai-sp>:nth-child(3n+1){color:var(--muted);padding-right:20px}.chai-sp>b{font-size:17px;font-weight:700;color:var(--text,inherit)}.chai-sp>b:nth-child(3n+1){color:inherit}.chai-chart-head{display:flex;justify-content:space-between;align-items:baseline;gap:8px;margin-bottom:6px}#chaiChart svg{width:100%;height:auto;display:block}.chai-stats3{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:10px 0}.chai-stats3 .insight{padding:10px 8px;min-width:0}.chai-stats3 .insight strong{font-size:18px;display:block;white-space:nowrap}.chai-stats3 .insight small{font-size:12px}.chai-today-head{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:4px}.chai-daylabel{position:relative;display:inline-flex;align-items:center;gap:6px;font-size:16px;font-weight:650;cursor:pointer}.chai-daylabel input{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer;border:0;padding:0;font-size:16px}.chai-daynav{display:flex;gap:6px}.chai-daynav button{all:unset;box-sizing:border-box;width:34px;height:34px;border-radius:50%;background:var(--theme-soft);color:var(--theme);display:flex;align-items:center;justify-content:center;font-size:20px;font-weight:700;cursor:pointer}.chai-daynav button:disabled{opacity:.3;cursor:default}.chai-daynav button:focus-visible{outline:2px solid var(--theme);outline-offset:2px}.chai-backtoday{all:unset;font-size:12px;font-weight:600;color:var(--theme);cursor:pointer;margin-left:10px;text-decoration:underline}.chai-daysub{font-size:12px;color:var(--muted);margin:0 0 8px}.chai-brands{width:100%;border-collapse:collapse;margin-top:4px}.chai-brands th,.chai-brands td{padding:9px 0;border-bottom:1px solid var(--line);text-align:right;font-size:14px;font-variant-numeric:tabular-nums}.chai-brands th:first-child,.chai-brands td:first-child{text-align:left}.chai-brands th{color:var(--muted);font-size:12px;font-weight:600}.chai-brands tr.tot td{font-weight:700;border-bottom:0}.chai-last{font-size:13px;color:var(--muted);margin:10px 0 2px}.chai-last b{color:var(--ink,inherit)}.chai-tabs,.chai-seg{display:flex;gap:4px;background:var(--theme-soft);border-radius:14px;padding:4px;margin:12px 0}.chai-seg{margin:6px 0 12px}.chai-tabs button,.chai-seg button{all:unset;box-sizing:border-box;flex:1;text-align:center;padding:9px 6px;border-radius:10px;font-size:14px;font-weight:600;color:var(--muted);cursor:pointer}.chai-tabs button.on,.chai-seg button.on{background:#fff;color:var(--theme);box-shadow:0 1px 3px rgba(0,0,0,.08)}.chai-tabs button:focus-visible,.chai-seg button:focus-visible{outline:2px solid var(--theme);outline-offset:2px}.chai-pane{display:none}.chai-pane.on{display:block}.chai-fold{margin-top:22px;background:#fff;border:1px solid var(--line);border-radius:18px;padding:0 16px}.chai-fold>summary{list-style:none;cursor:pointer;padding:14px 0;font-weight:650;font-size:16px;display:flex;justify-content:space-between;align-items:center}.chai-fold>summary::-webkit-details-marker{display:none}.chai-fold>summary::after{content:'▾';color:var(--muted);transition:transform .2s}.chai-fold[open]>summary::after{transform:rotate(180deg)}.chai-fold .formcard{border:0;box-shadow:none;background:none;padding:0 0 16px;margin:0}.chai-fold .formcard+.formcard{border-top:1px solid var(--line);padding-top:16px}.chai-brandrow{display:flex;align-items:center;gap:10px;margin:0 0 12px}.chai-brandrow label{font-size:13px;color:var(--muted);margin:0}.chai-brandrow select{flex:1;min-width:0;background:#fff;border:1px solid var(--line);border-radius:12px;padding:9px 10px;font-size:15px}.chai-brandrow button{all:unset;font-size:13px;font-weight:600;color:var(--theme);text-decoration:underline;cursor:pointer;white-space:nowrap}.qsub{display:block;font-size:12px;font-weight:500;opacity:.8;margin-top:2px}.chai-today-grid>.chai-num:nth-of-type(odd){color:var(--ink)}.chai-stats3{gap:0;border-top:1px solid var(--line);padding-top:12px;margin:12px 0 10px}.chai-stats3 .insight{background:none;border:0;border-radius:0;padding:0 10px;min-width:0}.chai-stats3 .insight:first-child{padding-left:0}.chai-stats3 .insight+.insight{border-left:1px solid var(--line)}.chai-sp{background:none;border:0;padding:0}.chai-sp>*{border-top-color:rgba(0,0,0,.09)}.chai-daysub{font-size:13px}.chai-brands th{font-size:13px}.chai-edit{padding:12px 0;border-bottom:1px solid var(--line)}.chai-edit .field{margin-bottom:8px}.chai-today-grid>.chai-num{font-size:20px;font-weight:600;padding:8px 0}.chai-today-grid>.chai-who{padding:8px 0}.chai-today .hc-grid{margin:8px 0 16px}.chai-today .chai-daysub{margin:10px 0 0;padding-top:10px;border-top:1px solid var(--line);font-size:13px}`; document.head.appendChild(style);
    const section=document.createElement('section'); section.className='view'; section.id='chai';
    section.innerHTML=`<div id="chaiModule">
      <header><div class="top"><div class="brand">Chai & Cigarettes</div><div class="month" id="chaiMonth"></div></div></header>
      <div class="chai-tabs" id="chaiTabs"><button type="button" class="on" data-pane="today">Today</button><button type="button" data-pane="insights">Insights</button></div>
      <div class="chai-pane on" id="chaiPaneToday">
      <div class="chai-since" id="chaiSinceCard" style="margin:14px 0"></div>
      <div class="chai-today"><div class="chai-today-head"><div><label class="chai-daylabel"><span id="chaiDayText">Today</span><span aria-hidden="true" style="font-size:11px;color:var(--muted)">▼</span><input type="date" id="chaiDayPick" aria-label="Choose a date"></label><button type="button" class="chai-backtoday" id="chaiBackToday" style="display:none">Back to today</button></div><div class="chai-daynav"><button type="button" id="chaiDayPrev" aria-label="Previous day">‹</button><button type="button" id="chaiDayNext" aria-label="Next day">›</button></div></div><div class="hc-grid" id="chaiSummary"></div><span id="chaiMyToday" style="display:none"></span><div class="chai-today-grid"><span></span><small>Cigarettes</small><small>Chai</small><span class="chai-who">Me</span><strong class="chai-num" id="myCigCount">0</strong><strong class="chai-num" id="myTeaCount">0</strong><span class="chai-who">Group</span><strong class="chai-num" id="groupCigCount">0</strong><strong class="chai-num" id="groupTeaCount">0</strong><span class="chai-who">OC</span><strong class="chai-num" id="ocCigCount">0</strong><strong class="chai-num" id="ocTeaCount">0</strong></div><div class="chai-daysub" id="chaiDaySub"></div></div>
      <div class="sectionhead"><h2>Quick add</h2><span class="subtle" id="chaiAddTo">One tap per item</span></div>
      <div class="chai-seg" id="chaiWho"><button type="button" class="on" data-who="my">Me</button><button type="button" data-who="group">Group</button><button type="button" data-who="oc">OC</button></div>
      <div class="actions"><button class="primary" type="button" id="qCig">＋ Cigarette</button><button class="secondary" type="button" id="qHalf">＋ Half chai</button><button class="secondary" type="button" id="qFull">＋ Full chai</button><button class="secondary" type="button" id="qUndo">Undo last</button></div>
      <div class="formcard chai-panel" id="chaiPricesPanel" style="margin-top:20px"><div class="sectionhead" style="margin-top:0"><h2>Prices & Brands</h2><span class="subtle">Select before adding</span></div>
        <div class="field"><label for="chaiBrandSelect">Selected cigarette brand</label><select id="chaiBrandSelect"></select></div>
        <div class="row"><div class="field"><label for="chaiBrandName">Brand name</label><input id="chaiBrandName" maxlength="35" placeholder="e.g. Gold Flake"></div><div class="field"><label for="chaiCigPrice">Price per cigarette (₹)</label><input id="chaiCigPrice" type="number" min="0" step="0.01" inputmode="decimal"></div></div>
        <div class="chai-brand-actions"><button class="secondary" type="button" id="chaiSaveBrand">Add brand</button><button class="secondary" type="button" id="chaiDeleteBrand">Delete brand</button></div>
        <div class="row" style="margin-top:10px"><div class="field"><label for="chaiHalfPrice">Half chai (₹)</label><input id="chaiHalfPrice" type="number" min="0" step="0.01"></div><div class="field"><label for="chaiFullPrice">Full chai (₹)</label><input id="chaiFullPrice" type="number" min="0" step="0.01"></div></div>
        <button class="primary" type="button" id="chaiSaveTea">Save tea prices</button>
      </div>
      </div>
      <div class="chai-pane" id="chaiPaneInsights">
      <div class="chai-section-title">Spending · <span id="chaiSpendMonth"></span></div>
      <div class="chai-spend"><div class="chai-mini">Total recorded spending</div><div class="chai-total" id="chaiTotalSpend">₹0</div><div class="chai-sp">
        <span></span><small>Me</small><small>Group</small>
        <span>Cigarettes</span><span id="chaiMyCigSpend">₹0</span><span id="chaiGroupCigSpend">₹0</span>
        <span>Tea</span><span id="chaiMyTeaSpend">₹0</span><span id="chaiGroupTeaSpend">₹0</span>
        <b>Total</b><b id="chaiMySpend">₹0</b><b id="chaiGroupSpend">₹0</b></div><div class="chai-mini" id="chaiOCMonth" style="margin-top:10px"></div></div>
      <div class="chai-section-title">Cigarette reduction tracker</div><div class="formcard"><div class="chai-chart-head"><strong>My cigarettes · last 7 days</strong><span class="chai-mini">Target per day: <span id="chaiTargetDisplay">Not set</span></span></div><div id="chaiChart"></div><div class="chai-stats3"><div class="insight"><small>7-day avg</small><strong id="chaiAverage">—</strong></div><div class="insight"><small>Streak</small><strong id="chaiStreak">—</strong></div><div class="insight"><small>Saved this month</small><strong id="chaiSaved">—</strong></div></div><div class="note" id="chaiSavedNote"></div><div class="note" id="chaiReductionNote">Start tracking to establish your baseline. No pressure or alerts.</div></div>
            <div class="sectionhead"><h2>Consumption & spending report</h2><span class="subtle">Load when needed</span></div><button class="secondary" id="chaiShowReport" type="button" style="width:100%">View Chai report</button><div id="chaiReport" class="formcard chai-hidden chai-panel"></div>
      <div class="sectionhead"><h2>Transaction history</h2><span class="subtle">Load only when needed</span></div><button class="secondary" id="chaiShowHistory" type="button" style="width:100%">View Chai history</button><div id="chaiHistory" class="formcard chai-hidden chai-panel"></div>
      <details class="chai-fold"><summary>Reduction goal</summary><div class="formcard"><div class="row" style="margin-top:10px"><div class="field"><label for="chaiBaseline">Baseline cigarettes / day</label><input id="chaiBaseline" type="number" min="0" step="1"></div><div class="field"><label for="chaiTarget">Target cigarettes / day</label><input id="chaiTarget" type="number" min="0" step="1"></div></div><div class="field"><label for="chaiTargetDate">Target date (optional)</label><input id="chaiTargetDate" type="date"></div><div class="field"><label for="chaiMinGap">Minimum gap between cigarettes, in minutes (optional)</label><input id="chaiMinGap" type="number" min="0" step="5" inputmode="numeric" placeholder="e.g. 90"></div><button class="primary" id="chaiSaveGoal" type="button">Save reduction goal</button></div>
      </details>
      </div>
    </div>`;
    document.querySelector('main').appendChild(section);
    document.getElementById('chaiTabs').addEventListener('click',e=>{const b=e.target.closest('button[data-pane]');if(b)setPane(b.dataset.pane);});
    document.getElementById('chaiWho').addEventListener('click',e=>{const b=e.target.closest('button[data-who]');if(b)setWho(b.dataset.who);});
    document.getElementById('qCig').addEventListener('click',()=>addWho('cigarette'));
    document.getElementById('qHalf').addEventListener('click',()=>addWho('half'));
    document.getElementById('qFull').addEventListener('click',()=>addWho('full'));
    document.getElementById('qUndo').addEventListener('click',()=>{if(addTo==='oc')undoOC();else undoLast(addTo);});
    document.getElementById('chaiDayPrev').addEventListener('click',()=>setViewDate(shiftDay(vd(),-1)));
    document.getElementById('chaiDayNext').addEventListener('click',()=>setViewDate(shiftDay(vd(),1)));
    document.getElementById('chaiBackToday').addEventListener('click',()=>setViewDate(null));
    document.getElementById('chaiDayPick').addEventListener('change',e=>{if(e.target.value)setViewDate(e.target.value);});
    document.getElementById('chaiBrandSelect').addEventListener('change',selectBrand);
    document.getElementById('chaiSaveBrand').addEventListener('click',saveBrand);document.getElementById('chaiCigPrice').addEventListener('change',updateBrandPrice);
    document.getElementById('chaiDeleteBrand').addEventListener('click',deleteBrand);
    document.getElementById('chaiSaveTea').addEventListener('click',saveTea);
    document.getElementById('chaiSaveGoal').addEventListener('click',saveGoal);
    document.getElementById('chaiShowReport').addEventListener('click',toggleReport);
    document.getElementById('chaiShowHistory').addEventListener('click',toggleHistory);
    fillSettings(); renderModule();
  }
  function fillSettings(){const sel=document.getElementById('chaiBrandSelect');sel.innerHTML=settings.brands.map(b=>`<option value="${esc(b.id)}">${esc(b.name)}</option>`).join('');sel.value=settings.activeBrandId;const b=activeBrand()||{name:'',price:0};document.getElementById('chaiBrandName').value=b.name;document.getElementById('chaiCigPrice').value=b.price||'';document.getElementById('chaiHalfPrice').value=settings.halfTea||'';document.getElementById('chaiFullPrice').value=settings.fullTea||'';document.getElementById('chaiBaseline').value=settings.baseline||'';document.getElementById('chaiTarget').value=settings.target||'';document.getElementById('chaiTargetDate').value=settings.targetDate||'';document.getElementById('chaiMinGap').value=settings.minGap||'';paintQuick();}
  function selectBrand(){settings.activeBrandId=document.getElementById('chaiBrandSelect').value;persistSettings();fillSettings();}
  function saveBrand(){
    const nameEl=document.getElementById('chaiBrandName'),priceEl=document.getElementById('chaiCigPrice');
    const name=nameEl.value.trim(),price=Number(priceEl.value||0);
    if(!name)return showToast('Enter a cigarette brand name.');
    if(price<=0)return showToast('Enter the price of one cigarette.');
    if(settings.brands.some(x=>x.name.toLowerCase()===name.toLowerCase()))return showToast('That brand is already in your list.');
    const b={id:'brand-'+Date.now(),name,price};
    settings.brands.push(b);settings.activeBrandId=b.id;
    persistSettings();fillSettings();showToast('Brand added.');
  }
  function updateBrandPrice(){
    const b=activeBrand(),name=document.getElementById('chaiBrandName').value.trim(),price=Number(document.getElementById('chaiCigPrice').value||0);
    if(!b||name.toLowerCase()!==b.name.toLowerCase()||price<=0||price===b.price)return;
    b.price=price;persistSettings();paintQuick();showToast(b.name+' price updated.');
  }
  function deleteBrand(){
    const brand=activeBrand();
    if(!brand)return showToast('No cigarette brand selected.');
    if(settings.brands.length<=1)return showToast('Add another brand before deleting the last one.');
    if(!confirm(`Delete ${brand.name} from your brand list? Previous entries and their spending will be kept.`))return;
    settings.brands=settings.brands.filter(b=>b.id!==brand.id);
    settings.activeBrandId=settings.brands[0].id;
    persistSettings();
    fillSettings();
    renderModule();
    showToast(`${brand.name} deleted. Previous entries were kept.`);
  }
  function saveTea(){settings.halfTea=Number(document.getElementById('chaiHalfPrice').value||0);settings.fullTea=Number(document.getElementById('chaiFullPrice').value||0);persistSettings();paintQuick();showToast('Tea prices saved.');}
  function saveGoal(){settings.baseline=Math.max(0,Number(document.getElementById('chaiBaseline').value||0));settings.target=Math.max(0,Number(document.getElementById('chaiTarget').value||0));settings.targetDate=document.getElementById('chaiTargetDate').value;settings.minGap=Math.max(0,Math.round(Number(document.getElementById('chaiMinGap').value||0)));persistSettings();renderModule();showToast('Reduction goal saved.');}
function addEntry(owner,kind){
  const b=activeBrand();
  let amount,label,item;

  if(kind==='cigarette'){
    amount=Number(b?.price||0);
    label='Cigarette';
    item=b?.name||'Cigarette';
  }else if(kind==='half'){
    amount=Number(settings.halfTea);
    label='Half chai';
    item=label;
  }else{
    amount=Number(settings.fullTea);
    label='Full chai';
    item=label;
  }

  if(!(amount>0))
    return showToast(kind==='cigarette'
      ?'Set the selected brand price per cigarette first.'
      :'Set the tea price first.');

  const record={
    id:crypto.randomUUID?crypto.randomUUID():String(Date.now())+'-'+Math.random().toString(16).slice(2),
    type:'expense',
    amount,
    category:CATEGORY,
    description:`${owner==='my'?'My':'Group'} · ${label}${kind==='cigarette'?' · '+item:''}`,
    date:vd(),
    created:stampFor(vd()),
    chaiMeta:{owner,kind,label,item,unitPrice:amount,brand:kind==='cigarette'?item:'',...(isPast()?{backfilled:true}:{})}
  };

  transactions.push(record);
  save();
  renderModule();

  const name=kind==='cigarette'?'cigarette':'tea';
  const where=isPast()?' to '+dayLabelText(vd()):'';
  showToast(owner==='group'
    ?`1 ${name} added to Group${isPast()?' · '+dayLabelText(vd()):''}.`
    :`1 ${name} added${where}.`);
}
  function undoLast(owner){
  const last=entries()
    .filter(t=>meta(t).owner===owner&&t.date===vd())
    .sort((a,b)=>Number(b.created||0)-Number(a.created||0))[0];

  if(!last)
    return showToast(`No ${owner==='my'?'personal':'group'} entry to undo on ${dayLabelText(vd()).toLowerCase()}.`);

  const label=meta(last).label||'Entry';
  const canRestore=typeof showUndoToast==='function';

  if(!canRestore&&!confirm(`Undo last ${owner==='my'?'personal':'group'} entry?\n${label} · ${money(last.amount)}\n\nCancel / OK`))
    return;

  transactions=transactions.filter(t=>String(t.id)!==String(last.id));
  save();
  renderModule();

  if(canRestore)
    showUndoToast(`${label} removed.`,()=>{
      if(transactions.some(t=>String(t.id)===String(last.id)))return;
      transactions.push(last);
      save();
      renderModule();
    });
  else
    showToast('Entry undone.');
}
  function addOC(kind){
    ocList.push({id:(crypto.randomUUID?crypto.randomUUID():String(Date.now())+'-'+Math.random().toString(16).slice(2)),kind,label:kind==='cigarette'?'Cigarette':'Chai',date:vd(),created:stampFor(vd()),...(isPast()?{backfilled:true}:{})});
    saveOC();renderModule();
    showToast(`1 ${kind==='cigarette'?'cigarette':'chai'} added to OC${isPast()?' · '+dayLabelText(vd()):''}.`);
  }
  function undoOC(){
    const last=ocList.filter(o=>o.date===vd()).sort((a,b)=>Number(b.created||0)-Number(a.created||0))[0];
    if(!last)return showToast('No OC entry to undo on '+dayLabelText(vd()).toLowerCase()+'.');
    ocList=ocList.filter(o=>o.id!==last.id);saveOC();renderModule();
    if(typeof showUndoToast==='function')showUndoToast('OC '+last.label.toLowerCase()+' removed.',()=>{if(ocList.some(o=>o.id===last.id))return;ocList.push(last);saveOC();renderModule();});
    else showToast('OC entry removed.');
  }
  let addTo = 'my';
  const WHO_HINT = { my: 'One tap per item', group: 'Recorded in spending', oc: 'Free · not in spending' };
  function addWho(kind){
    if (addTo === 'oc') addOC(kind === 'cigarette' ? 'cigarette' : 'tea');
    else addEntry(addTo, kind);
  }
  function paintAddTo(){
    const e = document.getElementById('chaiAddTo'); if (!e) return;
    const d = vd(), past = d !== dateToday();
    e.textContent = past ? 'Adding to ' + dayLabelText(d) : WHO_HINT[addTo];
    e.style.color = past ? 'var(--theme)' : ''; e.style.fontWeight = past ? '650' : '';
  }
  function paintQuick(){
    if (!document.getElementById('qCig')) return;
    const ab = activeBrand(), oc = addTo === 'oc', b = ab || { name: '', price: 0 };
    const sub = t => `<span class="qsub">${t}</span>`;
    document.getElementById('qCig').innerHTML = '＋ Cigarette' + (oc ? '' : sub(esc(b.name) + ' · ' + money(b.price)));
    document.getElementById('qHalf').innerHTML = oc ? '＋ Chai' : '＋ Half chai' + sub(money(settings.halfTea));
    document.getElementById('qFull').innerHTML = '＋ Full chai' + sub(money(settings.fullTea));
    document.getElementById('qFull').style.display = oc ? 'none' : '';
  }
  function setWho(w){
    addTo = w;
    document.querySelectorAll('#chaiWho button').forEach(b => b.classList.toggle('on', b.dataset.who === w));
    paintQuick();
    paintAddTo();
  }
  function setPane(p){
    document.querySelectorAll('#chaiTabs button').forEach(b => b.classList.toggle('on', b.dataset.pane === p));
    document.getElementById('chaiPaneToday').classList.toggle('on', p === 'today');
    document.getElementById('chaiPaneInsights').classList.toggle('on', p === 'insights');
    window.scrollTo(0, 0);
  }
  function setViewDate(d){const t=dateToday();viewDate=(!d||d>=t)?null:d;renderModule();}
  function renderDayNav(){
    const txt=document.getElementById('chaiDayText');if(!txt)return;
    const d=vd(),t=dateToday();
    txt.textContent=dayLabelText(d);
    document.getElementById('chaiDayNext').disabled=d>=t;
    document.getElementById('chaiBackToday').style.display=d>=t?'none':'';
    const pk=document.getElementById('chaiDayPick');pk.max=t;pk.value=d;
    const rows=entries().filter(x=>x.date===d),me=sum(rows.filter(x=>meta(x).owner==='my')),gr=sum(rows.filter(x=>meta(x).owner==='group'));
    document.getElementById('chaiDaySub').textContent=money(me+gr)+' spent · Me '+money(me)+' · Group '+money(gr);
    const tgt=Number(settings.target)||0,myRows=rows.filter(x=>meta(x).owner==='my'),pc=myRows.filter(x=>meta(x).kind==='cigarette').length,pt=myRows.length-pc,oc=ocCount('cigarette',d),ot=ocCount('tea',d);
    if(typeof tilesHTML==='function')document.getElementById('chaiSummary').innerHTML=tilesHTML({cig:pc+oc,paidCig:pc,ocCig:oc,tea:pt+ot,paidTea:pt,ocTea:ot,target:tgt},'Me + OC. Group is not counted.');
    if(typeof paintSince==='function')paintSince(document.getElementById('chaiSinceCard'),'chai-since');
    paintAddTo();
  }
  function renderOC(){
    renderDayNav();
    const t=dateToday(),m0=t.slice(0,7)+'-01',set=(id,v)=>{const e=document.getElementById(id);if(e)e.textContent=v;};
    set('ocCigCount',ocCount('cigarette',vd()));set('ocTeaCount',ocCount('tea',vd()));document.querySelectorAll('#chaiModule .chai-num').forEach(e=>e.classList.toggle('zero',e.textContent.trim()==='0'));
    const oc1=ocCount('cigarette',m0,t),oc2=ocCount('tea',m0,t);set('chaiOCMonth','OC this month (free): '+oc1+(oc1===1?' cigarette':' cigarettes')+' · '+oc2+' chai');
  }
  function renderModule(){if(!document.getElementById('chaiModule'))return;const all=entries(),month=dateToday().slice(0,7),thisMonth=all.filter(t=>(t.date||'').slice(0,7)===month),my=thisMonth.filter(t=>meta(t).owner==='my'),group=thisMonth.filter(t=>meta(t).owner==='group'),todayRows=all.filter(t=>t.date===vd());document.getElementById('chaiMonth').textContent=monthTitle(month);document.getElementById('chaiSpendMonth').textContent=monthTitle(month);document.getElementById('chaiTotalSpend').textContent=money(sum(thisMonth));document.getElementById('chaiMySpend').textContent=money(sum(my));document.getElementById('chaiGroupSpend').textContent=money(sum(group));const cigS=a=>money(sum(a.filter(t=>meta(t).kind==='cigarette'))),teaS=a=>money(sum(a.filter(t=>meta(t).kind!=='cigarette')));document.getElementById('chaiMyCigSpend').textContent=cigS(my);document.getElementById('chaiMyTeaSpend').textContent=teaS(my);document.getElementById('chaiGroupCigSpend').textContent=cigS(group);document.getElementById('chaiGroupTeaSpend').textContent=teaS(group);document.getElementById('chaiMyToday').textContent=`${todayRows.filter(t=>meta(t).owner==='my').length} today`;document.getElementById('myCigCount').textContent=count(todayRows,'cigarette','my');document.getElementById('myTeaCount').textContent=count(todayRows,'half','my')+count(todayRows,'full','my');document.getElementById('groupCigCount').textContent=count(todayRows,'cigarette','group');document.getElementById('groupTeaCount').textContent=count(todayRows,'half','group')+count(todayRows,'full','group');renderOC();renderReduction(all);renderProgress(all);}
  function renderProgress(all){
    const host=document.getElementById('chaiChart');if(!host)return;
    const todayD=dateToday(),tgt=Number(settings.target)||0,base=Number(settings.baseline)||0;
    const addDays=(d,n)=>{const x=new Date(d+'T12:00:00');x.setDate(x.getDate()+n);return x.toLocaleDateString('en-CA');};
    const mineAll=all.filter(t=>meta(t).owner==='my'),by={};
    mineAll.filter(t=>meta(t).kind==='cigarette').forEach(t=>{by[t.date]=(by[t.date]||0)+1;});
    ocList.filter(o=>o.kind==='cigarette').forEach(o=>{by[o.date]=(by[o.date]||0)+1;});
    const first=[...mineAll.map(t=>t.date),...ocList.map(o=>o.date)].sort()[0];
    const days=[];for(let i=6;i>=0;i--)days.push(addDays(todayD,-i));
    const vals=days.map(d=>by[d]||0),max=Math.max(1,tgt,...vals),W=300,slot=W/7,bw=24,base0=104,ph=78;
    let svg='<svg viewBox="0 0 300 130" role="img" aria-label="Cigarettes per day, last 7 days">';
    days.forEach((d,i)=>{
      const v=vals[i],h=v?Math.max(4,Math.round(v/max*ph)):2,x=Math.round(i*slot+(slot-bw)/2),over=tgt>0&&v>tgt,isT=d===todayD;
      const fill=over?'var(--muted)':'var(--theme)';
      svg+=`<rect x="${x}" y="${base0-h}" width="${bw}" height="${h}" rx="4" style="fill:${fill};opacity:${isT?1:.75}"/>`;
      svg+=`<text x="${x+bw/2}" y="${base0-h-5}" text-anchor="middle" style="font-size:12px;font-weight:600;fill:var(--text,currentColor)">${v}</text>`;
      const lab=new Date(d+'T12:00:00').toLocaleDateString('en-IN',{weekday:'short'});
      svg+=`<text x="${x+bw/2}" y="123" text-anchor="middle" style="font-size:11px;fill:var(--muted);font-weight:${isT?700:400}">${isT?'Today':lab}</text>`;
    });
    if(tgt>0){const y=base0-Math.round(tgt/max*ph);svg+=`<line x1="0" x2="300" y1="${y}" y2="${y}" style="stroke:var(--muted);stroke-width:1;stroke-dasharray:4 4"/>`;}
    host.innerHTML=svg+'</svg>';
    // streak: completed days (up to yesterday) at or under target, since tracking began
    let streak=0;
    if(first&&tgt>0){let d=addDays(todayD,-1);while(d>=first&&streak<3650){if((by[d]||0)<=tgt){streak++;d=addDays(d,-1);}else break;}}
    document.getElementById('chaiStreak').textContent=tgt>0?streak+(streak===1?' day':' days'):'Set target';
    // money saved this month vs baseline (completed days only)
    const sv=document.getElementById('chaiSaved'),note=document.getElementById('chaiSavedNote');
    const price=Number(activeBrand()?.price||0),monthStart=todayD.slice(0,8)+'01',yest=addDays(todayD,-1);
    const start=first&&first>monthStart?first:monthStart;
    if(!(base>0)){sv.textContent='—';note.textContent='Set your baseline cigarettes per day below to see money saved and your streak. No pressure or alerts.';return;}
    if(!first||start>yest){sv.textContent='—';note.textContent='Savings start counting from your first full day of tracking.';return;}
    let n=0,actual=0;for(let d=start;d<=yest;d=addDays(d,1)){n++;actual+=by[d]||0;}
    const fewer=base*n-actual,saved=fewer>0?fewer*price:0;
    sv.textContent=money(saved);
    note.textContent=`Since ${dayLabel(start)} (${n} full ${n===1?'day':'days'}): ${fewer>0?fewer+' fewer':Math.abs(fewer)+' more'} cigarettes than your baseline of ${base}/day, valued at ${money(price)} each.`+(tgt>0?'':' Set a target to track a streak.');
  }
  function renderReduction(all){const now=new Date(dateToday()+'T12:00:00'),start=new Date(now);start.setDate(start.getDate()-6);const days=[];for(let i=0;i<7;i++){const d=new Date(start);d.setDate(start.getDate()+i);days.push(d.toLocaleDateString('en-CA'));}const counts=days.map(d=>all.filter(t=>t.date===d&&meta(t).owner==='my'&&meta(t).kind==='cigarette').length+ocCount('cigarette',d));const avg=counts.reduce((a,b)=>a+b,0)/7;document.getElementById('chaiAverage').textContent=avg.toFixed(1);document.getElementById('chaiTargetDisplay').textContent=settings.target?String(settings.target):'Not set';let note='Your seven-day average counts all your cigarettes, including free OC ones.';if(settings.baseline>0){const diff=settings.baseline-avg;note+=diff>=0?` You are ${diff.toFixed(1)} below your baseline of ${settings.baseline}/day.`:` You are ${Math.abs(diff).toFixed(1)} above your baseline of ${settings.baseline}/day.`;}if(settings.targetDate)note+=` Target date: ${dayLabel(settings.targetDate)}.`;document.getElementById('chaiReductionNote').textContent=note;}
  function toggleReport(){const host=document.getElementById('chaiReport'),show=host.classList.contains('chai-hidden');host.classList.toggle('chai-hidden');document.getElementById('chaiShowReport').textContent=show?'Hide Chai report':'View Chai report';if(show)renderChaiReport();}
  function renderChaiReport(){const host=document.getElementById('chaiReport');const all=entries();host.innerHTML=`<div class="field"><label for="chaiPeriod">Report period</label><select id="chaiPeriod"><option value="today">Today</option><option value="week">This week</option><option value="month" selected>This month</option><option value="year">This year</option><option value="custom">Custom dates</option></select></div><div class="row chai-hidden" id="chaiCustomDates"><div class="field"><label>From</label><input type="date" id="chaiFrom"></div><div class="field"><label>To</label><input type="date" id="chaiTo"></div></div><button class="secondary" id="chaiApplyPeriod" type="button" style="width:100%;margin:8px 0">Apply period</button><div id="chaiReportBody"></div>`;document.getElementById('chaiPeriod').addEventListener('change',e=>document.getElementById('chaiCustomDates').classList.toggle('chai-hidden',e.target.value!=='custom'));document.getElementById('chaiApplyPeriod').addEventListener('click',()=>renderChaiReportBody(all));renderChaiReportBody(all);}
  function renderChaiReportBody(all){const period=document.getElementById('chaiPeriod').value,todayDate=dateToday();let from,to;if(period==='today')from=to=todayDate;else if(period==='week'){const d=new Date(todayDate+'T12:00:00');d.setDate(d.getDate()-6);from=d.toLocaleDateString('en-CA');to=todayDate;}else if(period==='month'){from=todayDate.slice(0,7)+'-01';to=todayDate;}else if(period==='year'){from=todayDate.slice(0,4)+'-01-01';to=todayDate;}else{from=document.getElementById('chaiFrom').value;to=document.getElementById('chaiTo').value;}if(!from||!to||from>to){showToast('Choose a valid date range.');return;}const rows=all.filter(t=>t.date>=from&&t.date<=to),mine=rows.filter(t=>meta(t).owner==='my'),group=rows.filter(t=>meta(t).owner==='group');const block=(title,list,owner)=>{const cig=count(list,'cigarette',owner),half=count(list,'half',owner),full=count(list,'full',owner),tea=half+full;return `<h3>${title}</h3><table class="chai-table"><tr><td>Cigarettes</td><td>${cig}</td></tr><tr><td>Half chai</td><td>${half}</td></tr><tr><td>Full chai</td><td>${full}</td></tr><tr><th>Total chai</th><th>${tea}</th></tr></table>`;};const bm={};rows.filter(t=>meta(t).kind==='cigarette').forEach(t=>{const b=meta(t).brand||meta(t).item||'Unknown',r=bm[b]||(bm[b]={me:0,group:0,spent:0});if(meta(t).owner==='group')r.group++;else r.me++;r.spent+=Number(t.amount)||0;});const brandRows=Object.entries(bm).sort((a,b)=>b[1].spent-a[1].spent),bt=brandRows.reduce((a,[,r])=>({me:a.me+r.me,group:a.group+r.group,spent:a.spent+r.spent}),{me:0,group:0,spent:0});const brandHTML=brandRows.length?`<table class="chai-brands"><tr><th>Brand</th><th>Me</th><th>Group</th><th>Spent</th></tr>${brandRows.map(([b,r])=>`<tr><td>${esc(b)}</td><td>${r.me}</td><td>${r.group}</td><td>${money(r.spent)}</td></tr>`).join('')}<tr class="tot"><td>Total</td><td>${bt.me}</td><td>${bt.group}</td><td>${money(bt.spent)}</td></tr></table><div class="note">Bought cigarettes only. Free OC cigarettes aren’t included.</div>`:'<div class="note">No cigarette entries in this period.</div>';const spend=(list,kind)=>money(sum(list.filter(t=>meta(t).kind===kind)));document.getElementById('chaiReportBody').innerHTML=`<div class="chai-mini">${dayLabel(from)} – ${dayLabel(to)}</div>${block('My consumption',mine,'my')}${block('Group consumption',group,'group')}${ocBlock(from,to)}<h3>Spending breakdown</h3><table class="chai-table"><tr><td>My cigarettes</td><td>${spend(mine,'cigarette')}</td></tr><tr><td>My tea</td><td>${money(sum(mine.filter(t=>meta(t).kind==='half'||meta(t).kind==='full')))}</td></tr><tr><td>Group cigarettes</td><td>${spend(group,'cigarette')}</td></tr><tr><td>Group tea</td><td>${money(sum(group.filter(t=>meta(t).kind==='half'||meta(t).kind==='full')))}</td></tr></table><h3>Spending by brand</h3>${brandHTML}`;}
  function toggleHistory(){const host=document.getElementById('chaiHistory'),show=host.classList.contains('chai-hidden');host.classList.toggle('chai-hidden');document.getElementById('chaiShowHistory').textContent=show?'Hide Chai history':'View Chai history';if(show)renderChaiHistory();}
  let histFilter='all',histEdit=null;
  const newId=()=>crypto.randomUUID?crypto.randomUUID():String(Date.now())+'-'+Math.random().toString(16).slice(2);
  const findEntry=id=>{const t=transactions.find(x=>String(x.id)===String(id));if(t&&t.chaiMeta)return{src:'tx',rec:t};const o=ocList.find(x=>String(x.id)===String(id));return o?{src:'oc',rec:o}:null;};
  const noonStamp=day=>new Date(day+'T12:00:00').getTime()+(entries().filter(t=>t.date===day).length+ocList.filter(o=>o.date===day).length)*1000;
  const itemOptions=who=>who==='oc'?[['cigarette','Cigarette'],['tea','Chai']]:[['cigarette','Cigarette'],['half','Half chai'],['full','Full chai']];
  const defaultAmount=(item,brandName)=>{if(item==='half')return Number(settings.halfTea)||0;if(item==='full')return Number(settings.fullTea)||0;const b=settings.brands.find(x=>x.name===brandName);return Number(b&&b.price||0);};
  function histRow(t){
    const m=meta(t);
    return `<div class="transaction"><div class="dot">${m.kind==='cigarette'?'↗':'＋'}</div><div class="txinfo"><div class="txname">${esc(m.owner==='group'?'Group':m.owner==='oc'?'OC':'My')} · ${esc(m.label||'Entry')}${m.brand?' · '+esc(m.brand):''}</div><div class="txmeta">${dayLabel(t.date)} · ${t.created&&!m.backfilled?new Date(Number(t.created)).toLocaleTimeString('en-IN',{hour:'numeric',minute:'2-digit'}):'Added later'}</div><div class="txactions" style="margin-top:8px"><button type="button" class="editbtn" data-act="edit" data-id="${esc(t.id)}">Edit</button><button type="button" class="danger" data-act="del" data-id="${esc(t.id)}">Delete</button></div></div><div class="txamt">${m.owner==='oc'?'Free':money(t.amount)}</div></div>`;
  }
  function histEditPanel(t){
    const f=findEntry(t.id);if(!f)return '';
    const isTx=f.src==='tx',who=isTx?f.rec.chaiMeta.owner:'oc',item=isTx?f.rec.chaiMeta.kind:f.rec.kind,brand=isTx?(f.rec.chaiMeta.brand||''):'',amount=isTx?f.rec.amount:0;
    const brands=settings.brands.map(x=>x.name);if(brand&&!brands.includes(brand))brands.unshift(brand);
    const selBrand=brand||(activeBrand()&&activeBrand().name)||brands[0]||'';
    const opt=(v,l,sel)=>`<option value="${esc(v)}"${sel?' selected':''}>${esc(l)}</option>`;
    return `<div class="chai-edit" data-id="${esc(t.id)}"><div class="row"><div class="field"><label>Date</label><input type="date" data-f="date" value="${esc(f.rec.date)}" max="${dateToday()}"></div><div class="field"><label>Who</label><select data-f="who">${opt('my','Me',who==='my')}${opt('group','Group',who==='group')}${opt('oc','OC (free)',who==='oc')}</select></div></div><div class="row"><div class="field"><label>Item</label><select data-f="item">${itemOptions(who).map(o=>opt(o[0],o[1],o[0]===item)).join('')}</select></div><div class="field" data-w="brand" style="${item==='cigarette'&&who!=='oc'?'':'display:none'}"><label>Brand</label><select data-f="brand">${brands.map(n=>opt(n,n,n===selBrand)).join('')}</select></div></div><div class="field" data-w="amount" style="${who==='oc'?'display:none':''}"><label>Amount paid (₹)</label><input type="number" step="0.01" min="0" inputmode="decimal" data-f="amount" value="${amount||''}"></div><div class="actions" style="margin-top:10px"><button type="button" class="primary" data-act="save">Save</button><button type="button" class="secondary" data-act="cancel">Cancel</button></div></div>`;
  }
  function syncEdit(p,changed){
    const g=n=>p.querySelector('[data-f="'+n+'"]'),who=g('who').value,itemSel=g('item');
    if(changed==='who'){const prev=itemSel.value,opts=itemOptions(who),next=opts.some(o=>o[0]===prev)?prev:(who==='oc'?'tea':'half');itemSel.innerHTML=opts.map(o=>`<option value="${o[0]}"${o[0]===next?' selected':''}>${o[1]}</option>`).join('');}
    const item=itemSel.value;
    p.querySelector('[data-w="brand"]').style.display=(item==='cigarette'&&who!=='oc')?'':'none';
    p.querySelector('[data-w="amount"]').style.display=who==='oc'?'none':'';
    const amt=g('amount');
    if(who!=='oc'&&!amt.dataset.touched&&(changed==='who'||changed==='item'||changed==='brand')){const d=defaultAmount(item,g('brand').value);if(d>0)amt.value=d;}
  }
  function histSave(p){
    const id=p.dataset.id,g=n=>p.querySelector('[data-f="'+n+'"]'),found=findEntry(id);if(!found)return;
    const date=g('date').value,who=g('who').value,item=g('item').value,brand=g('brand').value,amount=Math.round(Number(g('amount').value||0)*100)/100;
    if(!date||date>dateToday())return showToast('Choose a date that is not in the future.');
    if(who!=='oc'&&!(amount>0))return showToast('Enter the amount paid.');
    const old=found.rec,wasBack=found.src==='tx'?!!old.chaiMeta.backfilled:!!old.backfilled,changed=date!==old.date;
    const created=changed?noonStamp(date):(Number(old.created)||Date.now()),flag=(changed||wasBack)?{backfilled:true}:{};
    if(found.src==='tx')transactions=transactions.filter(x=>String(x.id)!==String(id));else ocList=ocList.filter(x=>String(x.id)!==String(id));
    if(who==='oc'){
      const kind=item==='cigarette'?'cigarette':'tea';
      ocList.push({id:found.src==='oc'?id:newId(),kind,label:kind==='cigarette'?'Cigarette':'Chai',date,created,...flag});
    }else{
      const label=item==='cigarette'?'Cigarette':item==='half'?'Half chai':'Full chai',name=item==='cigarette'?(brand||'Cigarette'):label;
      transactions.push({id:found.src==='tx'?id:newId(),type:'expense',amount,category:CATEGORY,description:`${who==='my'?'My':'Group'} · ${label}${item==='cigarette'?' · '+name:''}`,date,created,chaiMeta:{owner:who,kind:item,label,item:name,unitPrice:amount,brand:item==='cigarette'?name:'',...flag}});
    }
    if(found.src==='tx'||who!=='oc')save();
    if(found.src==='oc'||who==='oc')saveOC();
    histEdit=null;renderModule();renderChaiHistory();showToast('Entry updated.');
  }
  function histDelete(id){
    const found=findEntry(id);if(!found)return;
    const copy=JSON.parse(JSON.stringify(found.rec));
    if(found.src==='tx'){transactions=transactions.filter(x=>String(x.id)!==String(id));save();}else{ocList=ocList.filter(x=>String(x.id)!==String(id));saveOC();}
    histEdit=null;renderModule();renderChaiHistory();
    const restore=()=>{
      if(found.src==='tx'){if(!transactions.some(x=>String(x.id)===String(copy.id))){transactions.push(copy);save();}}
      else if(!ocList.some(x=>String(x.id)===String(copy.id))){ocList.push(copy);saveOC();}
      renderModule();renderChaiHistory();
    };
    if(typeof showUndoToast==='function')showUndoToast('Entry deleted.',restore);else showToast('Entry deleted.');
  }
  function renderChaiHistory(){
    const host=document.getElementById('chaiHistory');if(!host)return;
    const all=[...entries(),...ocList.map(o=>({id:o.id,date:o.date,created:o.created,amount:0,chaiMeta:{owner:'oc',kind:o.kind,label:o.label,backfilled:o.backfilled}}))].sort((a,b)=>b.date.localeCompare(a.date)||Number(b.created||0)-Number(a.created||0));
    const fopt=(v,l)=>`<option value="${v}"${histFilter===v?' selected':''}>${l}</option>`;
    host.innerHTML=`<div class="field"><label for="chaiHistoryFilter">Show entries</label><select id="chaiHistoryFilter">${fopt('all','All')}${fopt('my','My entries')}${fopt('group','Group entries')}${fopt('oc','OC entries')}</select></div><div id="chaiHistoryList"></div>`;
    const draw=()=>{
      const rows=all.filter(t=>histFilter==='all'||meta(t).owner===histFilter);
      document.getElementById('chaiHistoryList').innerHTML=rows.length?rows.map(t=>String(t.id)===String(histEdit)?histEditPanel(t):histRow(t)).join(''):'<div class="empty">No entries found.</div>';
    };
    host.onclick=e=>{const b=e.target.closest('[data-act]');if(!b)return;const a=b.dataset.act,p=b.closest('.chai-edit'),id=b.dataset.id||(p&&p.dataset.id);
      if(a==='edit'){histEdit=id;draw();}else if(a==='cancel'){histEdit=null;draw();}else if(a==='save')histSave(p);else if(a==='del')histDelete(id);};
    host.onchange=e=>{const t=e.target;if(t.id==='chaiHistoryFilter'){histFilter=t.value;draw();return;}const p=t.closest('.chai-edit');if(p&&t.dataset.f)syncEdit(p,t.dataset.f);};
    host.oninput=e=>{if(e.target.dataset&&e.target.dataset.f==='amount')e.target.dataset.touched='1';};
    draw();
  }
  // Always render from the latest saved transaction snapshot. This also
  // covers iOS Home Screen/PWA resumes where background JS may be suspended.
  function refreshChaiFromStorage(){
    ocList=readOC();
    if(typeof refreshTx==='function')refreshTx();
    renderModule();
  }
  window.renderChaiModule=renderModule;
  window.reloadChaiSettings=()=>{settings=readSettings();ocList=readOC();if(document.getElementById('chaiModule'))fillSettings();renderModule();};
  document.addEventListener('click',e=>{if(e.target.closest('nav button[data-view="chai"]'))requestAnimationFrame(refreshChaiFromStorage);});
  window.addEventListener('storage',e=>{if(e.key==='myExpenses.transactions.v1')requestAnimationFrame(refreshChaiFromStorage);if(e.key===OC_KEY){ocList=readOC();renderModule();}if(e.key===SETTINGS_KEY){settings=readSettings();if(document.getElementById('chaiModule')){fillSettings();refreshChaiFromStorage();}}});
  window.addEventListener('pageshow',refreshChaiFromStorage);
  window.addEventListener('focus',refreshChaiFromStorage);
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshChaiFromStorage();});
  if('BroadcastChannel' in window){try{const channel=new BroadcastChannel('myExpenses.sync.v1');channel.addEventListener('message',e=>{if(e.data?.type==='transactions-updated')refreshChaiFromStorage();});}catch(e){}}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',ensureUI);else ensureUI();
})();
