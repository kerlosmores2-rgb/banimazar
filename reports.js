// ===== التقارير الشهرية وتقرير المرور =====
// رأس الصفحة المطبوعة: اسم الشركة يميناً والشعار يساراً ثم خط
const printHead = () => `<div class="phead"><div><b>شركة مياه الشرب والصرف الصحي بالمنيا</b><br>إحدى الشركات التابعة للشركة القابضة لمياه الشرب والصرف الصحي<br>فرع بني مزار - إدارة الصرف الصحي</div><img src="${$('.top img')?.src || 'logo.png'}" alt="الشعار"></div>`;
// التوقيعات أسفل الطباعة، واسم مدير المحطة للمحطة المختارة
const sign = st => `<div class="sig">${[...(st ? [['مدير المحطة', st.manager || '................']] : []), ['مدير المحطات', 'كيرلس موريس يعقوب'], ['نائب مدير الفرع لشؤون الصرف الصحي', 'مهندس/ منصور رجب عبدالله'], ['مدير عام فرع بني مزار', 'كيميائي/ إكرامي ممدوح أبو السعود']].map(([a, b]) => `<span><b>${a}</b><br>${esc(b)}</span>`).join('')}</div>`;
const grid = rows => `<div class="w"><table>${rows.map(([a, b]) => `<tr><th>${a}<td>${esc(b ?? '')}`).join('')}</table></div>`;
const total = (rows, k) => r2(rows.reduce((s, r) => s + +(r[k] || 0), 0));
const printBar = '<button class="btn" id="pr">🖨️ طباعة / PDF</button>';

// عناوين التقارير الواضحة (تظهر في القائمة وفي رأس التقرير المطبوع)
const TITLES = {
  sludge: 'تقرير كميات الحمأة بمحطات المعالجة',
  staff: 'تقرير العاملين: الأعداد حسب الفئة والوظيفة والمؤهل وكشف الأسماء',
  water: 'بيان كمية مياه الصرف الصحي المرفوعة وتكلفتها لكل محطة',
  diesel: 'بيان رصيد السولار لماكينات الديزل (السابق والوارد والمستهلك والمتبقي)',
  runs: 'تقرير استهلاك السولار لماكينات الديزل ومعدلات الاستهلاك',
  feed: 'البيان المجمع لكمية مياه الصرف المرفوعة والواردة لمحطات المعالجة',
  sum: 'البيان المجمع لاستهلاك المحطات من الكهرباء والسولار والمياه النظيفة والكلور',
  asset: 'تقرير حالة أصل (المواصفات الفنية وسجل الأعطال والصيانة)',
  down: 'تقرير الأصول المعطلة والمتوقفة وأسباب التوقف والإجراءات المتخذة',
  'eq:محول': 'تقرير البيانات الفنية للمحولات الكهربائية بالمحطات',
  'eq:مولد': 'تقرير البيانات الفنية لمولدات الديزل بالمحطات',
  'eq:طلمبات': 'تقرير البيانات الفنية للطلمبات بالمحطات',
  'eq:جهاز ألترا سونيك': 'تقرير أجهزة قياس الألترا سونيك بالمحطات وحالتها',
  't:pumping': 'تقرير ساعات تشغيل الطلمبات وكميات مياه الصرف المرفوعة',
  't:power': 'تقرير فواتير الكهرباء: قراءات المحولات والاستهلاك وقيمته',
  't:water_use': 'تقرير استهلاك مياه الشرب النظيفة بالمحطات وقراءات العدادات',
  't:diesel': 'تقرير الحركة الشهرية للسولار وقيمته',
  't:faults': 'تقرير أعطال الأصول وأعمال الصيانة والإصلاح',
  't:parts': 'تقرير قطع الغيار المطلوبة للمحطات وحالة توريدها',
  't:claims': 'تقرير مطالبات غرامة معامل القدرة الكهربائية',
  't:treatment': 'تقرير التشغيل الشهري لمحطات المعالجة (المياه المعالجة والاستهلاك وقيمته)',
  't:assets': 'سجل الأصول الثابتة بالمحطات ومواصفاتها الفنية',
  't:stations': 'بيان البيانات الأساسية لمحطات الصرف الصحي',
  't:buildings': 'بيان مباني المحطات ومساحاتها',
  't:employees': 'بيان العاملين بالمحطات ووظائفهم ومؤهلاتهم',
  't:archive': 'تقرير أرشيف المستندات والمكاتبات وفواتير الكهرباء'
};

async function reports(m) {
  const month = new Date(new Date().getFullYear(), new Date().getMonth() - 1, 15).toISOString().slice(0, 7);
  const kinds = [['water', 'بيان كمية المياه وتكلفتها (نموذج المحطة)'], ['diesel', 'بيان رصيد السولار (نموذج المحطة)'], ['runs', 'تقرير استهلاك السولار'], ['feed', 'البيان المجمع لكمية المياه المرفوعة'], ['sludge', 'الحمأة'], ['staff', 'أعداد العاملين'], ['asset', 'تقرير حالة أصل'], ['down', 'تقرير الأصول المعطلة والمتوقفة'], ['eq:محول', 'تقرير المحولات'], ['eq:مولد', 'تقرير المولدات'], ['eq:طلمبات', 'تقرير الطلمبات'], ['eq:جهاز ألترا سونيك', 'تقرير أجهزة الألترا سونيك'], ['sum', 'البيان المجمع للاستهلاك'], ...['pumping', 'power', 'water_use', 'diesel', 'faults', 'parts', 'claims', 'treatment', 'assets', 'stations', 'buildings', 'employees', 'archive'].filter(k => k !== 'employees').map(k => ['t:' + k, T[k][0]])];
  const source = k => ({ water: 'pumping', sum: 'pumping', feed: 'pumping', diesel: 'diesel', runs: 'diesel', asset: 'assets', down: 'assets', staff: 'employees', sludge: 'treatment' })[k] || (k.startsWith('eq:') ? 'assets' : k.slice(2));
  kinds.splice(0, kinds.length, ...kinds.filter(([k]) => pageOk(source(k))));
  m.innerHTML = `<div class="bar"><label>التقرير<select id="rk">${kinds.map(([a, b]) => `<option value="${a}">${TITLES[a] || b}</option>`).join('')}</select></label><label>من شهر<input type="month" id="ra" value="${month}"></label><label>إلى شهر<input type="month" id="rb" value="${month}"></label><label id="jl" style="display:none">الفئة أو الوظيفة (لعرض الأسماء)<select id="jf"><option value="*">كل العاملين</option><option value="">الأعداد فقط بدون أسماء</option>${Object.entries(JOB_GROUPS).map(([g, list]) => `<optgroup label="${g}"><option value="g:${g}">كل ${g}</option>${list.map(j => `<option value="${j}">${j}</option>`).join('')}</optgroup>`).join('')}</select></label><label id="al" hidden>الأصل<select id="as"></select></label><button class="btn" id="go">عرض</button>${printBar}<button class="btn" id="csv">Excel (CSV)</button></div>
  <details class="pick"><summary id="ps">المحطات: كل المحطات</summary><label><input type="checkbox" id="allst" checked> <b>كل المحطات</b></label><div class="checks">${myStations().map(s => `<label><input type="checkbox" value="${s.id}" checked> ${esc(s.name)}</label>`).join('')}</div><button type="button" class="btn o" onclick="this.parentElement.open=false">تم (إغلاق القائمة)</button></details><div id="out"></div>`;
  // تقرير حالة أصل: محطة واحدة ثم أصل من أصولها
  const assetPick = () => {
    const on = $('#rk').value === 'asset', ids = [...document.querySelectorAll('.checks input:checked')].map(x => +x.value);
    $('#al').style.display = on ? '' : 'none';
    $('#jl').style.display = $('#rk').value === 'staff' ? '' : 'none';
    if (on) $('#as').innerHTML = options(DB.assets.filter(a => ids.includes(a.station_id)).map(a => [a.id, stName(a.station_id) + ' - ' + a.name]), '', 'اختر الأصل');
  };
  $('#al').style.display = 'none';
  setTimeout(() => assetPick());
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
    if (k === 'sludge' || k === 't:treatment') h = await plantReport(k === 'sludge', list, a, b, D) + sign();
    else if (k === 'staff') h = await staffReport(list, ids.length === myStations().length, $('#jf').value) + sign();
    else if (k === 'asset') h = await assetReport(+$('#as').value);
    else if (k === 'down') h = await downReport(list) + sign();
    else if (k === 'water') h = list.map(s => {
      const w = of('pumping', s), p = of('power', s), d = of('diesel', s), u = of('water_use', s).sort((x, y) => x.month.localeCompare(y.month));
      const pumps = DB.assets.filter(x => x.station_id === s.id && x.category === 'طلمبة رئيسية');
      return `${printHead()}<h3>نموذج بيان بكمية المياه وتكلفة مباشرة لمياه الصرف المرفوعة: ${esc(s.name)} عن ${period}</h3>` + grid([
        ['كود المحطة', s.code], ['نوع المحطة', s.kind], ['اسم المحطة', s.name], ['الطاقة التصميمية (م3/س)', s.design_capacity], ['عدد الطلمبات', s.pumps_count ?? pumps.length], ['تصرف الطلمبات (م3/س)', pumps.map(x => x.name + ': ' + x.flow_m3h).join('، ')],
        ['ساعات التشغيل', total(w, 'hours')], ['كمية المياه المرفوعة (م3)', total(w, 'water')], ['اسم المصب', s.outfall], ['نطاق الخدمة', s.service_area],
        
        // آخر ست خانات: المستهلك وقيمته للكهرباء والسولار ومياه النظافة
        ['الكهرباء المستهلكة (كيلووات ساعة)', nf(total(p, 'kwh'))], ['قيمة الكهرباء (جنيه)', nf(total(p, 'amount'))],
        ['السولار المستهلك (لتر)', nf(total(d, 'consumed'))], ['قيمة السولار (جنيه)', nf(total(d, 'fuel_cost'))],
        ['مياه النظافة المستهلكة (م3)', nf(total(u, 'qty'))], ['قيمة مياه النظافة (جنيه)', nf(total(u, 'amount'))]]) + sign(s);
    }).join('');
    else if (k === 'diesel') h = list.map(s => {
      const d = of('diesel', s).sort((x, y) => x.month.localeCompare(y.month));
      return `${printHead()}<h3>بيان برصيد استهلاك السولار لماكينة الديزل: ${esc(s.name)} عن ${period}</h3>` + (d.length ? grid([['رصيد أول المدة', d[0].opening], ['الوارد خلال المدة', total(d, 'received')], ['الإجمالي', r2(+d[0].opening + total(d, 'received'))], ['المستهلك', total(d, 'consumed')], ['الباقي من الرصيد', d.at(-1).closing]]) : '<p>لا يوجد رصيد مسجل.</p>') + fuelRates([s]) + sign(s);
    }).join('');
    else if (k === 'runs') h = list.map(s => `${printHead()}<h3>تقرير استهلاك السولار: ${esc(s.name)} عن ${period}</h3>` + table('diesel', of('diesel', s)) + fuelRates([s]) + sign(s)).join('');
    else if (k === 'feed') h = feedReport(list, s => total(of('pumping', s), 'water'), period);
    else if (k.startsWith('eq:')) h = equipReport(k.slice(3), list) + sign();
    else if (k === 'sum') {
      const tr = await all('treatment');
      const chlorine = s => total(tr.filter(r => { const d = r.month.slice(0, 7); return r.station_id === s.id && d >= a && d <= b; }), 'cl_cost');
      // محطة المعالجة: مياهها هي الوارد من المحطات التي تصب فيها مباشرة
      const lifted = s => s.kind === 'معالجة' ? r2(DB.stations.filter(f => f.parent_id == s.id).reduce((n, f) => n + total(of('pumping', f), 'water'), 0)) : total(of('pumping', s), 'water');
      const rows = list.map(s => [s.code, s.name, lifted(s), total(of('power', s), 'amount'), total(of('diesel', s), 'fuel_cost'), total(of('water_use', s), 'amount'), chlorine(s)]);
      h = `<h3>${TITLES.sum} عن ${period}</h3><div class="w"><table><tr>${['كود المحطة', 'اسم المحطة', 'كمية المياه المرفوعة (م3)', 'قيمة استهلاك الكهرباء (جنيه)', 'قيمة استهلاك السولار (جنيه)', 'قيمة استهلاك المياه (جنيه)', 'قيمة استهلاك الكلور (جنيه)'].map(x => '<th>' + x).join('')}${rows.map(r => '<tr>' + r.map((v, i) => '<td>' + esc(i > 1 ? nf(v) : v)).join('')).join('')}<tr><th>الإجمالي<th><th>${[3, 4, 5, 6].map(i => '<th>' + nf(rows.reduce((n, r) => n + r[i], 0))).join('')}</table></div>` + sign();
    } else {
      const t = k.slice(2), rows = (await all(t)).filter(r => {
        const sid = t === 'stations' ? r.id : r.station_id, d = (r.month || r.fault_date || r.request_date || (t === 'archive' && r.date) || '').slice(0, 7);
        return (ids.includes(sid) || (!sid && t === 'archive')) && (!d || (d >= a && d <= b)) && (t !== 'claims' || (r.year >= a.slice(0, 4) && r.year <= b.slice(0, 4)));
      });
      if (t === 'archive') await signFiles(rows);
      const timed = !['assets', 'stations', 'buildings', 'employees'].includes(t);
      h = `<h3>${TITLES[k]}${timed ? ' عن ' + period : ''}</h3>` + table(t, rows) + (t === 'diesel' ? fuelRates(list) : '') + sign();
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
    h += `<h3>محطات الرفع التابعة لـ ${esc(p.name)} (كود ${esc(p.code)})</h3>${head}${body(mine)}<tr><th colspan="4">إجمالي كمية المياه الواردة لمحطة المعالجة<th>${nf(inflow.reduce((t, s) => t + water(s), 0))}<tr><th colspan="4">إجمالي كمية المياه المعالجة (الوارد × 0.999)<th>${nf(inflow.reduce((t, s) => t + water(s), 0) * 0.999)}</table></div>`;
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

// ----- أعداد العاملين: بالفئة والوظيفة والمؤهل ولكل محطة -----
async function staffReport(list, allStations, filter) {
  const ids = list.map(s => s.id);
  const emps = (await all('employees')).filter(e => ids.includes(e.station_id) || (!e.station_id && allStations));
  const groupOf = j => Object.keys(JOB_GROUPS).find(g => JOB_GROUPS[g].includes(j)) || 'غير محدد';
  const count = key => emps.reduce((m, e) => (m[key(e)] = (m[key(e)] || 0) + 1, m), {});
  const tbl = (head, rows) => `<div class="w"><table><tr>${head.map(x => '<th>' + x).join('')}${rows.map(r => '<tr>' + r.map(c => '<td>' + esc(c)).join('')).join('')}</table></div>`;
  const groups = [...Object.keys(JOB_GROUPS), 'غير محدد'].filter(g => emps.some(e => groupOf(e.job) === g));
  let h = `<h3>${TITLES.staff} (الإجمالي: ${emps.length})</h3>` +
    '<h3>حسب الفئة</h3>' + tbl(['الفئة', 'العدد'], groups.map(g => [g, emps.filter(e => groupOf(e.job) === g).length])) +
    '<h3>حسب الوظيفة</h3>' + tbl(['الوظيفة', 'العدد'], Object.entries(count(e => e.job || 'غير محدد')).sort((a, b) => b[1] - a[1])) +
    '<h3>حسب المؤهل</h3>' + tbl(['المؤهل', 'العدد'], Object.entries(count(e => e.qualification || 'غير مسجل')).sort((a, b) => b[1] - a[1])) +
    '<h3>توزيع الفئات على المحطات</h3>' + tbl(['المحطة', ...groups, 'الإجمالي'], [...list, { id: null, name: 'غير مسكنين' }].map(s => {
      const here = emps.filter(e => (e.station_id || null) === s.id);
      return here.length ? [s.name, ...groups.map(g => here.filter(e => groupOf(e.job) === g).length), here.length] : null;
    }).filter(Boolean));
  if (filter) {
    const found = emps.filter(e => filter === '*' || (filter.startsWith('g:') ? groupOf(e.job) === filter.slice(2) : e.job === filter));
    h += `<h3>أسماء: ${filter === '*' ? 'كل العاملين' : esc(filter.replace('g:', ''))} (العدد: ${found.length})</h3>` + tbl(['الكود', 'الاسم', 'الوظيفة', 'المؤهل', 'المحطة', 'رقم التواصل'], found.map(e => [e.code, e.name, e.job, e.qualification, stName(e.station_id), e.phone]));
  }
  return h;
}

// ----- محطات المعالجة: التشغيل الشهري والحمأة -----
async function plantReport(sludge, list, a, b, D) {
  const tr = await all('treatment'), rows = [];
  const inRange = r => { const d = String(r.month).slice(0, 7); return d >= a && d <= b; };
  for (const s of list.filter(x => x.kind === 'معالجة')) {
    const feeds = D.pumping.filter(p => DB.stations.find(x => x.id === p.station_id)?.parent_id == s.id).map(p => ({ ...p, station_id: s.id }));
    const months = [...new Set([...tr, ...D.power, ...D.diesel, ...D.water_use, ...feeds].filter(r => r.station_id === s.id && inRange(r)).map(r => String(r.month).slice(0, 7)))].sort();
    for (const m of months) {
      const sum = (t, k) => total(t.filter(r => r.station_id === s.id && String(r.month).startsWith(m)), k);
      const inflow = r2(D.pumping.filter(p => DB.stations.find(x => x.id === p.station_id)?.parent_id == s.id && String(p.month).startsWith(m)).reduce((n, p) => n + +p.water, 0) * 0.999);
      const treated = sum(tr, 'treated_m3') || inflow;
      rows.push(sludge ? [s.name, m, treated, sum(tr, 'sludge_m3')]
        : [s.name, m, treated, sum(D.power, 'kwh'), sum(D.power, 'amount'), sum(D.water_use, 'qty'), sum(D.water_use, 'amount'), sum(D.diesel, 'consumed'), sum(D.diesel, 'fuel_cost'), sum(tr, 'chlorine_kg'), sum(tr, 'cl_cost')]);
    }
  }
  const head = sludge ? ['المحطة', 'الشهر', 'المياه المعالجة (م3)', 'كمية الحمأة (م3)']
    : ['المحطة', 'الشهر', 'المياه المعالجة (م3)', 'الكهرباء (ك.و.س)', 'قيمة الكهرباء (ج)', 'المياه النظيفة (م3)', 'قيمة المياه (ج)', 'السولار (لتر)', 'قيمة السولار (ج)', 'الكلور (كجم)', 'قيمة الكلور (ج)'];
  const title = `<h3>${TITLES[sludge ? 'sludge' : 't:treatment']} ${a === b ? 'عن ' + a : 'من ' + a + ' إلى ' + b}</h3>`;
  if (!rows.length) return title + '<p>لا توجد بيانات لمحطات معالجة في الاختيار الحالي.</p>';
  return title + `<div class="w"><table><tr>${head.map(x => '<th>' + x).join('')}${rows.map(r => '<tr>' + r.map((v, i) => '<td>' + esc(i > 1 ? nf(v) : v)).join('')).join('')}<tr><th>الإجمالي<th>${head.slice(2).map((_, i) => '<th>' + nf(rows.reduce((n, r) => n + r[i + 2], 0))).join('')}</table></div>`;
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
  return `<h3>${TITLES['eq:' + kind]} (العدد: ${rows.length})</h3><div class="w"><table><tr>${cols.map(c => '<th>' + c.l).join('')}${rows.map(r => '<tr>' + cols.map(c => '<td>' + esc(show(r, c))).join('')).join('')}</table></div>`;
}

// ----- تقارير المرور: إضافة وتعديل وحذف وبحث -----
async function inspect(m) {
  const mine = myStations().map(s => s.id);
  const rows = (await all('inspections')).filter(r => mine.includes(r.station_id)).sort((a, b) => String(b.date).localeCompare(a.date));
  const items = r => JSON.parse(r.items || '[]');
  m.innerHTML = `<div class="bar">${can('add') ? '<button class="btn" id="new">➕ تقرير مرور جديد</button>' : ''}<select id="fs">${options(myStations().map(s => [s.id, s.name]), '', 'كل المحطات')}</select><input id="find" placeholder="بحث بالتاريخ أو المتابع أو الأصل أو الملاحظات..."><button class="btn" id="see">عرض</button><button class="btn o" id="hide">إخفاء</button>${printBar}</div><div id="fm" class="noprint"></div><div id="list" class="noprint"></div><div id="view"></div>`;
  $('#pr').onclick = () => printReport('#view');
  const draw = () => {
    const sid = $('#fs').value, w = $('#find').value.trim();
    const found = rows.filter(r => (!sid || r.station_id == sid) && (!w || [r.date, r.inspector, r.notes, r.next, stName(r.station_id), items(r).flat().join(' ')].join(' ').includes(w)));
    $('#list').innerHTML = found.length ? `<div class="w"><table><tr><th>المحطة<th>تاريخ المرور<th>المتابع<th>أصول لا تعمل<th>المرور القادم<th class="act">إجراء</tr>${found.map(r => `<tr><td>${esc(stName(r.station_id))}<td>${esc(r.date)}<td>${esc(r.inspector)}<td>${items(r).filter(i => i[2] === 'لا يعمل').length}<td>${esc(r.next)}<td class="act"><button class="btn o" data-v="${r.id}">عرض</button> ${can('edit') ? `<button class="btn" data-e="${r.id}">تعديل</button> ` : ''}${can('delete') ? `<button class="btn x" data-d="${r.id}">حذف</button>` : ''}`).join('')}</table></div>` : '<p>لا توجد تقارير.</p>';
  };
  let shown = false;
  $('#fs').oninput = $('#find').oninput = () => shown && draw();
  $('#see').onclick = () => { shown = true; draw(); };
  $('#hide').onclick = () => { shown = false; $('#list').innerHTML = ''; $('#view').innerHTML = ''; };
  const open = (row = {}) => {
    $('#view').innerHTML = '';
    $('#fm').innerHTML = `<form class="f"><label>المحطة<select name="station_id" required>${options(myStations().map(s => [s.id, s.name]), row.station_id)}</select></label><label>تاريخ المرور<input type="date" name="date" required value="${esc(row.date || new Date().toISOString().slice(0, 10))}"></label><label>المتابع<input name="inspector" value="${esc(row.inspector)}"></label><label>موعد المرور القادم<input type="date" name="next" value="${esc(row.next)}"></label><label style="grid-column:1/-1">ملاحظات عامة<textarea name="notes">${esc(row.notes)}</textarea></label><div id="items" style="grid-column:1/-1"></div><button class="btn">${row.id ? 'حفظ التعديل' : 'حفظ التقرير'}</button><button type="button" class="btn x" id="no">إلغاء</button></form>`;
    const f = $('#fm form');
    // أصول المحطة: المحفوظ في التقرير أولاً، وإلا حالة الأصل الحالية
    const fill = () => {
      const sid = +f.elements.station_id.value, saved = sid === row.station_id ? items(row) : [];
      const assets = DB.assets.filter(a => a.station_id === sid).map(a => saved.find(i => i[0] === a.name && i[1] === a.category) || [a.name, a.category, a.status === 'متوقف' ? 'لا يعمل' : 'يعمل', '', '']);
      const extra = saved.filter(i => !assets.includes(i));
      $('#items').innerHTML = [...assets, ...extra].map(i => `<div class="bar" data-n="${esc(i[0])}" data-c="${esc(i[1])}"><b style="min-width:150px">${esc(i[0])} (${esc(i[1])})</b><select>${['يعمل', 'لا يعمل'].map(x => `<option${i[2] === x ? ' selected' : ''}>${x}</option>`).join('')}</select><input placeholder="الوصف" value="${esc(i[3])}"><input placeholder="ملاحظات" value="${esc(i[4])}"></div>`).join('') || (sid ? 'لا توجد أصول مسجلة لهذه المحطة.' : '');
    };
    f.elements.station_id.onchange = fill;
    fill();
    $('#no').onclick = () => $('#fm').innerHTML = '';
    f.onsubmit = async e => {
      e.preventDefault();
      const el = f.elements, d = { station_id: +el.station_id.value, date: el.date.value, inspector: el.inspector.value, next: el.next.value || null, notes: el.notes.value };
      d.items = JSON.stringify([...f.querySelectorAll('[data-n]')].map(x => [x.dataset.n, x.dataset.c, ...[...x.querySelectorAll('select,input')].map(i => i.value)]));
      await q(row.id ? sb.from('inspections').update(d).eq('id', row.id) : sb.from('inspections').insert(d));
      page('inspect');
    };
    f.scrollIntoView();
  };
  if ($('#new')) $('#new').onclick = () => open();
  let armed;
  $('#list').onclick = async e => {
    const { v, e: ed, d } = e.target.dataset, r = rows.find(x => x.id == (v || ed || d));
    if (!r) return;
    if (ed) return open(r);
    if (d) { if (armed !== d) { armed = d; e.target.textContent = 'تأكيد الحذف'; return; } await q(sb.from('inspections').delete().eq('id', d)); return page('inspect'); }
    $('#fm').innerHTML = '';
    $('#view').innerHTML = printHead() + `<h3>تقرير مرور: ${esc(stName(r.station_id))} بتاريخ ${esc(r.date)}</h3><div class="w"><table><tr><th>الأصل<th>النوع<th>الحالة<th>الوصف<th>ملاحظات${items(r).map(i => '<tr>' + i.map(c => '<td>' + esc(c)).join('')).join('')}</table></div>` + grid([['المتابع', r.inspector], ['ملاحظات عامة', r.notes], ['المرور القادم', r.next]]) + sign();
    $('#view').scrollIntoView();
  };
}

// ----- الأصول المعطلة والمتوقفة مع كل بيانات أعطالها وصيانتها -----
async function downReport(list) {
  const faults = await all('faults'), open = f => !f.repair_date;
  const cols = T.faults[1].filter(c => !['station_id', 'asset_id'].includes(c.k));
  const detail = fs => fs.length ? `<div class="w"><table><tr>${cols.map(c => '<th>' + c.l).join('')}${fs.sort((a, b) => String(b.fault_date).localeCompare(a.fault_date)).map(f => '<tr>' + cols.map(c => '<td>' + esc(f[c.k] ?? (c.k === 'repair_date' ? 'العطل قائم' : ''))).join('')).join('')}</table></div>` : '<p>لم يسجل سبب التوقف في قسم الأعطال والصيانة.</p>';
  let count = 0;
  const h = list.map(s => {
    const down = DB.assets.filter(a => a.station_id === s.id && ((a.status && a.status !== 'يعمل') || faults.some(f => f.asset_id === a.id && open(f))));
    const loose = faults.filter(f => f.station_id === s.id && !f.asset_id && open(f));
    if (!down.length && !loose.length) return '';
    count += down.length;
    return `<h3>${esc(s.name)} (كود ${esc(s.code)})</h3>` + down.map(a => `<p><b>${esc(a.name)}</b> - ${esc(a.category)} - الحالة: ${esc(a.status)}</p>` + detail(faults.filter(f => f.asset_id === a.id))).join('') + (loose.length ? '<p><b>أعطال قائمة غير مرتبطة بأصل محدد</b></p>' + detail(loose) : '');
  }).join('');
  return `<h3>${TITLES.down} (عدد الأصول: ${count})</h3>` + (h || '<p>لا توجد أصول معطلة أو متوقفة في المحطات المختارة.</p>');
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
