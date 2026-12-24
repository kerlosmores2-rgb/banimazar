// ===== التقارير الشهرية وتقرير المرور =====
// رأس الصفحة المطبوعة: اسم الشركة يميناً والشعار يساراً ثم خط
const printHead = () => `<div class="phead"><div><b>شركة مياه الشرب والصرف الصحي بالمنيا</b><br>إحدى الشركات التابعة للشركة القابضة لمياه الشرب والصرف الصحي<br>فرع بني مزار - إدارة الصرف الصحي</div><img src="${$('.top img')?.src || 'logo.png'}" alt="الشعار"></div>`;
// التوقيعات أسفل الطباعة، واسم مدير المحطة للمحطة المختارة
const sign = st => `<div class="sig">${[...(st ? [['مدير المحطة', st.manager || '................']] : []), ['مدير المحطات', 'كيرلس موريس يعقوب'], ['نائب مدير الفرع لشؤون الصرف الصحي', 'مهندس/ منصور رجب عبدالله'], ['مدير عام فرع بني مزار', 'كيميائي إكرامي ممدوح أبو السعود']].map(([a, b]) => `<span><b>${a}</b><br>${esc(b)}</span>`).join('')}</div>`;
const grid = rows => `<div class="w"><table>${rows.map(([a, b]) => `<tr><th>${a}<td>${esc(b ?? '')}`).join('')}</table></div>`;
const total = (rows, k) => r2(rows.reduce((s, r) => s + +(r[k] || 0), 0));
const printBar = '<button class="btn" id="pr">🖨️ طباعة / PDF</button>';

async function reports(m) {
  const month = new Date(new Date().getFullYear(), new Date().getMonth() - 1, 15).toISOString().slice(0, 7);
  const kinds = [['water', 'بيان كمية المياه وتكلفتها (نموذج المحطة)'], ['diesel', 'بيان رصيد السولار (نموذج المحطة)'], ['runs', 'تقرير استهلاك السولار'], ['feed', 'البيان المجمع لكمية المياه المرفوعة'], ['asset', 'تقرير حالة أصل'], ['eq:محول', 'تقرير المحولات'], ['eq:مولد', 'تقرير المولدات'], ['eq:طلمبات', 'تقرير الطلمبات'], ['eq:جهاز ألترا سونيك', 'تقرير أجهزة الألترا سونيك'], ['sum', 'البيان المجمع للاستهلاك'], ...['pumping', 'power', 'water_use', 'diesel', 'faults', 'parts', 'claims', 'treatment', 'assets', 'stations', 'buildings', 'employees', 'archive'].map(k => ['t:' + k, T[k][0]])];
  m.innerHTML = `<div class="bar"><label>التقرير<select id="rk">${kinds.map(([a, b]) => `<option value="${a}">${b}</option>`).join('')}</select></label><label>من شهر<input type="month" id="ra" value="${month}"></label><label>إلى شهر<input type="month" id="rb" value="${month}"></label><label id="al" hidden>الأصل<select id="as"></select></label><button class="btn" id="go">عرض</button>${printBar}<button class="btn" id="csv">Excel (CSV)</button></div>
  <details class="pick"><summary id="ps">المحطات: كل المحطات</summary><label><input type="checkbox" id="allst" checked> <b>كل المحطات</b></label><div class="checks">${myStations().map(s => `<label><input type="checkbox" value="${s.id}" checked> ${esc(s.name)}</label>`).join('')}</div></details><div id="out"></div>`;
  // تقرير حالة أصل: محطة واحدة ثم أصل من أصولها
  const assetPick = () => {
    const on = $('#rk').value === 'asset', ids = [...document.querySelectorAll('.checks input:checked')].map(x => +x.value);
    $('#al').style.display = on ? '' : 'none';
    if (on) $('#as').innerHTML = options(DB.assets.filter(a => ids.includes(a.station_id)).map(a => [a.id, stName(a.station_id) + ' - ' + a.name]), '', 'اختر الأصل');
  };
  $('#al').style.display = 'none';
  $('#rk').onchange = () => { if ($('#rk').value === 'asset') document.querySelectorAll('.checks input').forEach((x, i) => x.checked = !i); assetPick(); };
  const boxes = () => [...document.querySelectorAll('.checks input')];
  const picked = () => {
    const on = boxes().filter(x => x.checked);
    $('#allst').checked = on.length === boxes().length;
    $('#ps').textContent = 'المحطات: ' + ($('#allst').checked ? 'كل المحطات' : on.length === 1 ? stName(on[0].value) : on.length + ' محطة مختارة');
    assetPick();
  };
  $('#allst').onchange = e => { boxes().forEach(x => x.checked = e.target.checked); picked(); };
  boxes().forEach(x => x.onchange = picked);
  $('#rk').addEventListener?.('change', picked);
  $('#pr').onclick = () => printReport('#out');
  $('#csv').onclick = () => {
    const txt = [...$('#out').querySelectorAll('tr')].map(r => [...r.cells].map(c => '"' + c.textContent.replace(/^[=+@-]/, "'$&").replace(/"/g, '""') + '"').join()).join('\n');
    if (!txt) return toast('اضغط «عرض» أولاً');
    saveFile('report.csv', '\ufeff' + txt);
  };
  $('#go').onclick = async () => {
    const k = $('#rk').value, a = $('#ra').value, b = $('#rb').value;
    const ids = [...document.querySelectorAll('.checks input:checked')].map(x => +x.value), list = DB.stations.filter(s => ids.includes(s.id));
    const names = ['pumping', 'power', 'diesel', 'water_use'], D = Object.fromEntries(await Promise.all(names.map(async n => [n, await all(n)])));
    const of = (n, s) => D[n].filter(r => { const d = (r.month || r.date).slice(0, 7); return r.station_id === s.id && d >= a && d <= b; });
    const period = a === b ? a : `من ${a} إلى ${b}`;
    let h = '';
    if (k === 'asset') h = await assetReport(+$('#as').value);
    else if (k === 'water') h = list.map(s => {
      const w = of('pumping', s), p = of('power', s), d = of('diesel', s), u = of('water_use', s).sort((x, y) => x.month.localeCompare(y.month));
      const pumps = DB.assets.filter(x => x.station_id === s.id && x.category === 'طلمبة رئيسية');
      return `${printHead()}<h3>نموذج بيان بكمية المياه وتكلفة مباشرة لمياه الصرف المرفوعة: ${esc(s.name)} عن ${period}</h3>` + grid([
        ['كود المحطة', s.code], ['نوع المحطة', s.kind], ['اسم المحطة', s.name], ['الطاقة التصميمية (م3/س)', s.design_capacity], ['عدد الطلمبات', s.pumps_count ?? pumps.length], ['تصرف الطلمبات (م3/س)', pumps.map(x => x.name + ': ' + x.flow_m3h).join('، ')],
        ['ساعات التشغيل', total(w, 'hours')], ['كمية المياه المرفوعة (م3)', total(w, 'water')], ['كمية الكهرباء (ك.و.س)', total(p, 'kwh')], ['قيمة الكهرباء (جنيه)', total(p, 'amount')], ['اسم المصب', s.outfall], ['نطاق الخدمة', s.service_area],
        ['السولار المستهلك (لتر)', total(d, 'consumed')], ['عداد المياه: السابقة', u[0]?.previous], ['عداد المياه: الحالية', u.at(-1)?.current], ['فرق القراءة (م3)', total(u, 'qty')]]) + '<h3>تفاصيل تشغيل الطلمبات</h3>' + table('pumping', w) + sign(s);
    }).join('');
    else if (k === 'diesel') h = list.map(s => {
      const d = of('diesel', s).sort((x, y) => x.month.localeCompare(y.month));
      return `${printHead()}<h3>بيان برصيد استهلاك السولار لماكينة الديزل: ${esc(s.name)} عن ${period}</h3>` + (d.length ? grid([['رصيد أول المدة', d[0].opening], ['الوارد خلال المدة', total(d, 'received')], ['الإجمالي', r2(+d[0].opening + total(d, 'received'))], ['المستهلك', total(d, 'consumed')], ['الباقي من الرصيد', d.at(-1).closing]]) : '<p>لا يوجد رصيد مسجل.</p>') + fuelRates([s]) + sign(s);
    }).join('');
    else if (k === 'runs') h = list.map(s => `${printHead()}<h3>تقرير استهلاك السولار: ${esc(s.name)} عن ${period}</h3>` + table('diesel', of('diesel', s)) + fuelRates([s]) + sign(s)).join('');
    else if (k === 'feed') h = feedReport(list, s => total(of('pumping', s), 'water'), period);
    else if (k.startsWith('eq:')) h = equipReport(k.slice(3), list) + sign();
    else if (k === 'sum') {
      const rows = list.map(s => [s.code, s.name, s.kind, total(of('pumping', s), 'water'), total(of('power', s), 'kwh'), total(of('power', s), 'amount'), total(of('diesel', s), 'consumed'), total(of('water_use', s), 'qty')]);
      h = `<h3>البيان المجمع للمحطات عن ${period}</h3><div class="w"><table><tr>${['الكود', 'المحطة', 'النوع', 'المياه المرفوعة م3', 'الكهرباء ك.و.س', 'قيمتها ج', 'السولار لتر', 'مياه النظافة م3'].map(x => '<th>' + x).join('')}${rows.map(r => '<tr>' + r.map(v => '<td>' + esc(v)).join('')).join('')}<tr><th>الإجمالي<th><th>${[3, 4, 5, 6, 7].map(i => '<th>' + nf(rows.reduce((n, r) => n + r[i], 0))).join('')}</table></div>` + sign();
    } else {
      const t = k.slice(2), rows = (await all(t)).filter(r => {
        const sid = t === 'stations' ? r.id : r.station_id, d = (r.month || r.fault_date || r.request_date || (t === 'archive' && r.date) || '').slice(0, 7);
        return (ids.includes(sid) || (!sid && t === 'archive')) && (!d || (d >= a && d <= b)) && (t !== 'claims' || (r.year >= a.slice(0, 4) && r.year <= b.slice(0, 4)));
      });
      h = `<h3>${T[t][0]}</h3>` + table(t, rows) + (t === 'diesel' ? fuelRates(list) : '') + sign();
    }
    if (h && !['water', 'diesel', 'runs'].includes(k)) h = printHead() + h;
    else h = h.split('<div class="phead">').filter(Boolean).map(x => '<div class="page"><div class="phead">' + x + '</div>').join('');
    $('#out').innerHTML = h || '<p>اختر محطة واحدة على الأقل.</p>';
  };
}

// ----- البيان المجمع: المحطات مجمعة حسب محطة المعالجة التي تصب فيها -----
// إجمالي الوارد للمعالجة = المحطات التي تصب فيها مباشرة فقط، حتى لا تتكرر مياه المحطات الفرعية
function feedReport(list, water, period) {
  const plantOf = s => { const seen = []; while (s && s.kind !== 'معالجة' && !seen.includes(s.id)) { seen.push(s.id); s = DB.stations.find(x => x.id == s.parent_id); } return s?.kind === 'معالجة' ? s : null; };
  const lifts = list.filter(s => s.kind !== 'معالجة');
  const plants = DB.stations.filter(p => p.kind === 'معالجة' && (list.includes(p) || lifts.some(s => plantOf(s) === p)));
  let n = 0;
  const line = s => `<tr><td>${++n}<td>${esc(s.code)}<td>${esc(s.name)}<td>${esc(stName(s.parent_id))}<td>${nf(water(s))}`;
  const part = (title, rows) => rows.length ? `<tr><th colspan="5">${title}` + rows.map(line).join('') : '';
  const body = (rows) => part('المحطات الفرعية', rows.filter(s => s.kind === 'رفع فرعية')) + part('المحطات الرئيسية', rows.filter(s => s.kind !== 'رفع فرعية'));
  const head = '<div class="w"><table><tr><th>م<th>الكود<th>اسم المحطة<th>تصب في<th>كمية المياه المرفوعة م3';
  let h = `<p>السيد المهندس / رئيس قطاع التشغيل والصيانة شمال<br>تحية طيبة وبعد،،<br>مرسل لسيادتكم بيان بكمية المياه المرفوعة لمحطات الصرف الصحي عن ${period} كما هو موضح بالجدول:</p>`;
  for (const p of plants) {
    const mine = lifts.filter(s => plantOf(s) === p), inflow = mine.filter(s => s.parent_id == p.id);
    h += `<h3>محطات الرفع التابعة لـ ${esc(p.name)} (كود ${esc(p.code)})</h3>${head}${body(mine)}<tr><th colspan="4">إجمالي كمية المياه الواردة لمحطة المعالجة<th>${nf(inflow.reduce((t, s) => t + water(s), 0))}</table></div>`;
  }
  const loose = lifts.filter(s => !plantOf(s));
  if (loose.length) h += `<h3>محطات غير مربوطة بمحطة معالجة (حدد «تصب في محطة» من قسم المحطات)</h3>${head}${body(loose)}</table></div>`;
  return h + '<p>وتفضلوا بقبول وافر الاحترام</p>' + sign();
}

// ----- معدل استهلاك الوقود لماكينات الديزل (من بيانات المولدات في الأصول) -----
function fuelRates(list) {
  const rows = list.flatMap(s => DB.assets.filter(a => a.station_id === s.id && a.category === 'مولد').map(a => [s.name, a.name, a.motor_brand, a.fuel_load, a.fuel_noload]));
  return '<h3>معدل استهلاك الوقود لماكينات الديزل</h3>' + (rows.length ? `<div class="w"><table><tr>${['المحطة', 'المولد', 'ماركة المحرك', 'على الحمل (لتر/ساعة)', 'بدون حمل (لتر/ساعة)'].map(x => '<th>' + x).join('')}${rows.map(r => '<tr>' + r.map(v => '<td>' + esc(v ?? 'غير مسجل')).join('')).join('')}</table></div>` : '<p>لا يوجد مولد مسجل في أصول المحطة.</p>');
}

// ----- حالة أصل: المواصفات والأعطال وتاريخه -----
async function assetReport(id) {
  const x = DB.assets.find(a => a.id === id);
  if (!x) return '<p>اختر الأصل.</p>';
  const st = DB.stations.find(s => s.id === x.station_id);
  const faults = (await all('faults')).filter(f => f.asset_id === id);
  const visits = (await all('inspections')).filter(r => r.station_id === x.station_id).flatMap(r => JSON.parse(r.items || '[]').filter(i => i[0] === x.name && i[1] === x.category).map(i => [r.date, i[2], i[3], i[4]]));
  return `<h3>تقرير حالة أصل: ${esc(x.name)} - ${esc(st.name)}</h3>` + grid(T.assets[1].filter(c => c.k !== 'station_id' && x[c.k] != null && x[c.k] !== '').map(c => [c.l, show(x, c)])) + '<h3>الأعطال والإصلاحات</h3>' + table('faults', faults) + '<h3>قطع الغيار المطلوبة له</h3>' + table('parts', (await all('parts')).filter(r => r.asset_id === id)) + '<h3>تاريخه في تقارير المرور</h3>' + (visits.length ? `<div class="w"><table><tr><th>التاريخ<th>الحالة<th>الوصف<th>ملاحظات${visits.map(v => '<tr>' + v.map(c => '<td>' + esc(c)).join('')).join('')}</table></div>` : '<p>لا يوجد.</p>') + sign();
}

// ----- تقارير المحولات والمولدات والطلمبات -----
function equipReport(kind, list) {
  const match = a => kind === 'طلمبات' ? (CATS[a.category] || '').includes('flow_m3h') : a.category === kind;
  const rows = list.flatMap(s => DB.assets.filter(a => a.station_id === s.id && match(a)).map(a => ({ ...a, code: s.code })));
  const cols = [{ k: 'code', l: 'كود المحطة' }, ...T.assets[1]].filter(c => rows.some(r => r[c.k] != null && r[c.k] !== ''));
  if (!rows.length) return '<p>لا توجد أصول من هذا النوع في المحطات المختارة.</p>';
  return `<h3>تقرير ${kind === 'محول' ? 'المحولات' : kind === 'مولد' ? 'المولدات' : kind === 'طلمبات' ? 'الطلمبات' : 'أجهزة الألترا سونيك'} (العدد: ${rows.length})</h3><div class="w"><table><tr>${cols.map(c => '<th>' + c.l).join('')}${rows.map(r => '<tr>' + cols.map(c => '<td>' + esc(show(r, c))).join('')).join('')}</table></div>`;
}

// ----- تقرير المرور: يجلب أصول المحطة تلقائياً وينتظر حالتها -----
async function inspect(m) {
  const old = await all('inspections');
  m.innerHTML = `<form class="f"><label>المحطة<select name="station_id" required>${options(myStations().map(s => [s.id, s.name]))}</select></label><label>تاريخ المرور<input type="date" name="date" required></label><label>المتابع<input name="inspector"></label><label>موعد المرور القادم<input type="date" name="next"></label><label style="grid-column:1/-1">ملاحظات عامة<textarea name="notes"></textarea></label><div id="items" style="grid-column:1/-1"></div>${can('add') ? '<button class="btn">حفظ التقرير</button>' : ''}</form><div class="bar">${printBar}</div><h3 class="noprint">التقارير السابقة</h3><div id="old" class="noprint"></div><div id="view"></div>`;
  const f = m.querySelector('form'), mine = myStations().map(s => s.id), rows = old.filter(r => mine.includes(r.station_id)).reverse();
  $('#pr').onclick = () => printReport('#view');
  f.elements.station_id.onchange = e => $('#items').innerHTML = DB.assets.filter(a => a.station_id == e.target.value).map(a => `<div class="bar" data-n="${esc(a.name)}" data-c="${esc(a.category)}"><b style="min-width:150px">${esc(a.name)} (${esc(a.category)})</b><select>${['يعمل', 'لا يعمل'].map(x => `<option${a.status === 'متوقف' && x === 'لا يعمل' ? ' selected' : ''}>${x}</option>`).join('')}</select><input placeholder="الوصف"><input placeholder="ملاحظات"></div>`).join('') || 'لا توجد أصول مسجلة لهذه المحطة.';
  f.onsubmit = async e => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(f)); d.next = d.next || null; d.station_id = +d.station_id;
    d.items = JSON.stringify([...f.querySelectorAll('[data-n]')].map(x => [x.dataset.n, x.dataset.c, ...[...x.querySelectorAll('select,input')].map(i => i.value)]));
    await q(sb.from('inspections').insert(d)); page('inspect');
  };
  $('#old').innerHTML = rows.map(r => `<button class="btn" data-id="${r.id}">${esc(r.date)}، ${esc(stName(r.station_id))}</button> `).join('') || '<p>لا توجد تقارير.</p>';
  $('#old').onclick = e => {
    const r = rows.find(x => x.id == e.target.dataset.id); if (!r) return;
    f.style.display = 'none';
    $('#view').innerHTML = printHead() + `<h3>تقرير مرور: ${esc(stName(r.station_id))} بتاريخ ${esc(r.date)}</h3><div class="w"><table><tr><th>الأصل<th>النوع<th>الحالة<th>الوصف<th>ملاحظات${JSON.parse(r.items || '[]').map(i => '<tr>' + i.map(v => '<td>' + esc(v)).join('')).join('')}</table></div>` + grid([['المتابع', r.inspector], ['ملاحظات عامة', r.notes], ['المرور القادم', r.next]]) + sign();
  };
}
// ----- حفظ الملفات والطباعة -----
// داخل صفحة الديمو يمنع المتصفح الطباعة والتنزيل المباشر، فنستخدم خدمة التنزيل الخاصة بها
const inDemo = () => !!window.claude?.use;
async function saveFile(name, data) {
  if (inDemo()) {
    const d = await window.claude.use('downloads');
    if (!d) return toast('التنزيل غير متاح في هذه المعاينة');
    try { await d.save({ filename: name, data }); } catch { toast('لم يتم الحفظ'); }
    return;
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data])); a.download = name; a.click();
}
function printReport(sel) {
  const body = $(sel)?.innerHTML;
  if (!body) return toast('اعرض التقرير أولاً');
  if (!inDemo()) return print(); // في البرنامج الفعلي تفتح نافذة الطباعة مباشرة
  const css = document.querySelector('style')?.textContent || '';
  saveFile('report.html', `<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><style>${css} body{background:#fff;color:#000;padding:15px}.top,.top h1,.top small,th,h3{color:#000;background:none}table{background:none}th,td{border:1px solid #000}.sig{display:flex;justify-content:space-between;margin-top:35px}</style><body>${body}<script>onload=()=>print()<\/script></body></html>`);
}
start();
