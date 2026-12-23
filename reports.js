// ===== التقارير الشهرية وتقرير المرور =====
const SIGN = '<div class="sig"><span>مسئول البيان</span><span>رئيس المحطة</span><span>مدير المحطات</span><span>نائب مدير الفرع للصرف الصحي</span><span>مدير عام الفرع</span></div>';
const grid = rows => `<div class="w"><table>${rows.map(([a, b]) => `<tr><th>${a}<td>${esc(b ?? '')}`).join('')}</table></div>`;
const total = (rows, k) => r2(rows.reduce((s, r) => s + +(r[k] || 0), 0));
const printBar = '<button class="btn" id="pr">🖨️ طباعة / PDF</button>';

async function reports(m) {
  const month = new Date(new Date().getFullYear(), new Date().getMonth() - 1, 15).toISOString().slice(0, 7);
  const kinds = [['water', 'بيان كمية المياه وتكلفتها (نموذج المحطة)'], ['diesel', 'بيان رصيد السولار (نموذج المحطة)'], ['runs', 'تقرير استهلاك السولار بالورديات'], ['feed', 'البيان المجمع لكمية المياه المرفوعة'], ['eq:محول', 'تقرير المحولات'], ['eq:مولد', 'تقرير المولدات'], ['eq:طلمبات', 'تقرير الطلمبات'], ['sum', 'البيان المجمع للاستهلاك'], ...['pumping', 'power', 'water_use', 'diesel', 'faults', 'claims', 'treatment', 'assets', 'stations', 'buildings', 'employees', 'archive'].map(k => ['t:' + k, T[k][0]])];
  m.innerHTML = `<div class="bar"><label>التقرير<select id="rk">${kinds.map(([a, b]) => `<option value="${a}">${b}</option>`).join('')}</select></label><label>من شهر<input type="month" id="ra" value="${month}"></label><label>إلى شهر<input type="month" id="rb" value="${month}"></label><button class="btn" id="go">عرض</button>${printBar}<button class="btn" id="csv">Excel (CSV)</button></div>
  <div class="bar checks">${myStations().map(s => `<label><input type="checkbox" value="${s.id}" checked> ${esc(s.name)}</label>`).join('')}</div><div id="out"></div>`;
  $('#pr').onclick = () => print();
  $('#csv').onclick = () => { const txt = [...$('#out').querySelectorAll('tr')].map(r => [...r.cells].map(c => '"' + c.textContent.replace(/^[=+@-]/, "'$&").replace(/"/g, '""') + '"').join()).join('\n'); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + txt])); a.download = 'report.csv'; a.click(); };
  $('#go').onclick = async () => {
    const k = $('#rk').value, a = $('#ra').value, b = $('#rb').value;
    const ids = [...document.querySelectorAll('.checks input:checked')].map(x => +x.value), list = DB.stations.filter(s => ids.includes(s.id));
    const names = ['pumping', 'power', 'diesel', 'water_use', 'gen_runs'], D = Object.fromEntries(await Promise.all(names.map(async n => [n, await all(n)])));
    const of = (n, s) => D[n].filter(r => { const d = (r.month || r.date).slice(0, 7); return r.station_id === s.id && d >= a && d <= b; });
    const period = a === b ? a : `من ${a} إلى ${b}`;
    let h = '';
    if (k === 'water') h = list.map(s => {
      const w = of('pumping', s), p = of('power', s), d = of('diesel', s), u = of('water_use', s).sort((x, y) => x.month.localeCompare(y.month));
      const pumps = DB.assets.filter(x => x.station_id === s.id && x.category === 'طلمبة رئيسية');
      return `<h3>نموذج بيان بكمية المياه وتكلفة مباشرة لمياه الصرف المرفوعة: ${esc(s.name)} عن ${period}</h3>` + grid([
        ['كود المحطة', s.code], ['نوع المحطة', s.kind], ['اسم المحطة', s.name], ['الطاقة التصميمية (م3/س)', s.design_capacity], ['عدد الطلمبات', s.pumps_count ?? pumps.length], ['تصرف الطلمبات (م3/س)', pumps.map(x => x.name + ': ' + x.flow_m3h).join('، ')],
        ['ساعات التشغيل', total(w, 'hours')], ['كمية المياه المرفوعة (م3)', total(w, 'water')], ['كمية الكهرباء (ك.و.س)', total(p, 'kwh')], ['قيمة الكهرباء (جنيه)', total(p, 'amount')], ['اسم المصب', s.outfall], ['نطاق الخدمة', s.service_area],
        ['السولار المستهلك (لتر)', total(d, 'consumed')], ['عداد المياه: السابقة', u[0]?.previous], ['عداد المياه: الحالية', u.at(-1)?.current], ['فرق القراءة (م3)', total(u, 'qty')]]) + SIGN;
    }).join('');
    else if (k === 'diesel') h = list.map(s => {
      const d = of('diesel', s).sort((x, y) => x.month.localeCompare(y.month));
      return `<h3>بيان برصيد استهلاك السولار لماكينة الديزل: ${esc(s.name)} عن ${period}</h3>` + (d.length ? grid([['رصيد أول المدة', d[0].opening], ['الوارد خلال المدة', total(d, 'received')], ['الإجمالي', r2(+d[0].opening + total(d, 'received'))], ['المستهلك', total(d, 'consumed')], ['الباقي من الرصيد', d.at(-1).closing]]) : '<p>لا يوجد رصيد مسجل.</p>') + SIGN;
    }).join('');
    else if (k === 'runs') h = list.map(s => `<h3>تقرير استهلاك السولار: ${esc(s.name)} عن ${period}</h3>` + table('gen_runs', of('gen_runs', s)) + SIGN).join('');
    else if (k === 'feed') h = feedReport(list, s => total(of('pumping', s), 'water'), period);
    else if (k.startsWith('eq:')) h = equipReport(k.slice(3), list) + SIGN;
    else if (k === 'sum') {
      const rows = list.map(s => [s.code, s.name, s.kind, total(of('pumping', s), 'water'), total(of('power', s), 'kwh'), total(of('power', s), 'amount'), total(of('diesel', s), 'consumed'), total(of('water_use', s), 'qty')]);
      h = `<h3>البيان المجمع للمحطات عن ${period}</h3><div class="w"><table><tr>${['الكود', 'المحطة', 'النوع', 'المياه المرفوعة م3', 'الكهرباء ك.و.س', 'قيمتها ج', 'السولار لتر', 'مياه النظافة م3'].map(x => '<th>' + x).join('')}${rows.map(r => '<tr>' + r.map(v => '<td>' + esc(v)).join('')).join('')}<tr><th>الإجمالي<th><th>${[3, 4, 5, 6, 7].map(i => '<th>' + nf(rows.reduce((n, r) => n + r[i], 0))).join('')}</table></div>` + SIGN;
    } else {
      const t = k.slice(2), rows = (await all(t)).filter(r => {
        const sid = t === 'stations' ? r.id : r.station_id, d = (r.month || r.fault_date || (t === 'archive' && r.date) || '').slice(0, 7);
        return (ids.includes(sid) || (!sid && t === 'archive')) && (!d || (d >= a && d <= b)) && (t !== 'claims' || (r.year >= a.slice(0, 4) && r.year <= b.slice(0, 4)));
      });
      h = `<h3>${T[t][0]}</h3>` + table(t, rows) + SIGN;
    }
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
  return h + '<p>وتفضلوا بقبول وافر الاحترام</p><div class="sig"><span>مدير محطات الصرف</span><span>نائب مدير الفرع للصرف</span><span>مدير عام الفرع</span></div>';
}

// ----- تقارير المحولات والمولدات والطلمبات -----
function equipReport(kind, list) {
  const match = a => kind === 'طلمبات' ? (CATS[a.category] || '').includes('flow_m3h') : a.category === kind;
  const rows = list.flatMap(s => DB.assets.filter(a => a.station_id === s.id && match(a)).map(a => ({ ...a, code: s.code })));
  const cols = [{ k: 'code', l: 'كود المحطة' }, ...T.assets[1]].filter(c => rows.some(r => r[c.k] != null && r[c.k] !== ''));
  if (!rows.length) return '<p>لا توجد أصول من هذا النوع في المحطات المختارة.</p>';
  return `<h3>تقرير ${kind === 'محول' ? 'المحولات' : kind === 'مولد' ? 'المولدات' : 'الطلمبات'} (العدد: ${rows.length})</h3><div class="w"><table><tr>${cols.map(c => '<th>' + c.l).join('')}${rows.map(r => '<tr>' + cols.map(c => '<td>' + esc(show(r, c))).join('')).join('')}</table></div>`;
}

// ----- تقرير المرور: يجلب أصول المحطة تلقائياً وينتظر حالتها -----
async function inspect(m) {
  const old = await all('inspections');
  m.innerHTML = `<form class="f"><label>المحطة<select name="station_id" required>${options(myStations().map(s => [s.id, s.name]))}</select></label><label>تاريخ المرور<input type="date" name="date" required></label><label>المتابع<input name="inspector"></label><label>موعد المرور القادم<input type="date" name="next"></label><label style="grid-column:1/-1">ملاحظات عامة<textarea name="notes"></textarea></label><div id="items" style="grid-column:1/-1"></div>${can('add') ? '<button class="btn">حفظ التقرير</button>' : ''}</form><div class="bar">${printBar}</div><h3>التقارير السابقة</h3><div id="old"></div><div id="view"></div>`;
  const f = m.querySelector('form'), mine = myStations().map(s => s.id), rows = old.filter(r => mine.includes(r.station_id)).reverse();
  $('#pr').onclick = () => print();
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
    $('#view').innerHTML = `<h3>تقرير مرور: ${esc(stName(r.station_id))} بتاريخ ${esc(r.date)}</h3><div class="w"><table><tr><th>الأصل<th>النوع<th>الحالة<th>الوصف<th>ملاحظات${JSON.parse(r.items || '[]').map(i => '<tr>' + i.map(v => '<td>' + esc(v)).join('')).join('')}</table></div>` + grid([['المتابع', r.inspector], ['ملاحظات عامة', r.notes], ['المرور القادم', r.next]]) + SIGN;
  };
}
start();
