// ===== المؤشرات والتنبيهات والتقرير الشهري (صفحة واحدة) =====
NAMES.kpi = 'المؤشرات والتقرير الشهري';
PAGES.kpi = NAMES.kpi;

async function kpiPage(m) {
  const last = new Date(new Date().getFullYear(), new Date().getMonth() - 1, 15).toISOString().slice(0, 7);
  m.innerHTML = `<div class="bar"><label>الشهر<input type="month" id="km" value="${last}"></label><button class="btn" id="kgo">عرض</button><button class="btn" id="kpr">🖨️ طباعة / PDF</button></div><div id="out"></div>`;
  $('#kgo').onclick = drawKpi;
  $('#kpr').onclick = () => printReport('#out');
}

async function drawKpi() {
  const month = $('#km').value;
  const [y, mo] = month.split('-').map(Number);
  const before = new Date(Date.UTC(y, mo - 2, 15)).toISOString().slice(0, 7);
  const names = ['pumping', 'power', 'diesel', 'water_use', 'treatment', 'faults', 'parts', 'claims'];
  const D = Object.fromEntries(await Promise.all(names.map(async n => [n, await all(n)])));
  const stations = myStations(), ids = stations.map(s => s.id);
  const admin = ME.role === 'admin';
  const [emps, sal] = admin ? await Promise.all([all('employees'), all('salaries')]) : [[], []];
  const pay = (sid, mm) => emps.filter(e => e.station_id === sid).reduce((n, e) => n + salaryOf(sal, e.id, mm), 0);
  const sum = (t, k, sid, mm) => r2(D[t].filter(r => r.station_id === sid && String(r.month).startsWith(mm)).reduce((n, r) => n + +(r[k] || 0), 0));
  // محطة المعالجة: مياهها هي الوارد من المحطات التي تصب فيها مباشرة
  const water = (s, mm) => s.kind === 'معالجة' ? r2(DB.stations.filter(f => f.parent_id == s.id).reduce((n, f) => n + sum('pumping', 'water', f.id, mm), 0)) : sum('pumping', 'water', s.id, mm);
  const data = mm => stations.map(s => {
    const w = water(s, mm), kwh = sum('power', 'kwh', s.id, mm);
    const power = sum('power', 'amount', s.id, mm), diesel = sum('diesel', 'fuel_cost', s.id, mm);
    const other = r2(sum('water_use', 'amount', s.id, mm) + sum('treatment', 'cl_cost', s.id, mm));
    const cost = r2(power + diesel + other);
    const liters = sum('diesel', 'consumed', s.id, mm), cubic = sum('water_use', 'qty', s.id, mm), waterCost = sum('water_use', 'amount', s.id, mm);
    const chlorine = sum('treatment', 'chlorine_kg', s.id, mm), clCost = sum('treatment', 'cl_cost', s.id, mm), salary = pay(s.id, mm);
    return { s, w, kwh, liters, cubic, waterCost, chlorine, clCost, salary, power, diesel, other, cost, kpm: w && kwh ? kwh / w : null, cpm: w && cost ? cost / w : null };
  });
  const now = data(month), prev = data(before);
  const change = (a, b) => a != null && b ? (a - b) / b * 100 : null;
  const num = (v, d = 3) => v == null ? '-' : v.toFixed(d);
  const tbl = (head, rows) => rows.length ? `<div class="w"><table><tr>${head.map(h => '<th>' + h).join('')}${rows.map(r => '<tr>' + r.map(c => '<td>' + c).join('')).join('')}</table></div>` : '<p>لا يوجد.</p>';

  // ----- التنبيهات -----
  const alerts = [];
  const add = (type, s, text) => alerts.push([type, esc(s), esc(text)]);
  now.forEach((x, i) => {
    if (x.s.kind !== 'معالجة' && !x.w) add('بيانات ناقصة', x.s.name, 'لم تسجل المياه المرفوعة عن ' + month);
    if (!D.power.some(r => r.station_id === x.s.id && String(r.month).startsWith(month))) add('بيانات ناقصة', x.s.name, 'لم تسجل فاتورة الكهرباء عن ' + month);
    const c = change(x.kpm, prev[i].kpm);
    if (c > 15) add('استهلاك مرتفع', x.s.name, 'الكيلووات لكل م3 زاد ' + c.toFixed(0) + '% عن الشهر السابق');
  });
  const days = d => Math.floor((Date.now() - new Date(d)) / 864e5);
  D.faults.filter(f => !f.repair_date && ids.includes(f.station_id) && days(f.fault_date) > 7)
    .forEach(f => add('عطل متأخر', stName(f.station_id), (DB.assets.find(a => a.id === f.asset_id)?.name || '') + ' قائم منذ ' + days(f.fault_date) + ' يوم'));
  stations.forEach(s => {
    const c = D.claims.filter(r => r.station_id === s.id).sort((a, b) => b.year - a.year)[0];
    if (c?.pf && c.pf < .92) add('معامل القدرة', s.name, c.pf + ' أقل من 0.92 (سنة ' + c.year + ')');
  });
  const soon = new Date(Date.now() + 14 * 864e5).toISOString().slice(0, 10);
  DB.assets.filter(a => ids.includes(a.station_id) && a.next_oil_date && a.next_oil_date <= soon)
    .forEach(a => add('تغيير زيت', stName(a.station_id), a.name + ' موعده ' + a.next_oil_date));

  // ----- ملخص الشهر -----
  // إجمالي المياه: المحطات التي تصب في المعالجة مباشرة حتى لا تتكرر
  const plants = DB.stations.filter(s => s.kind === 'معالجة').map(s => s.id);
  const feeders = now.filter(x => plants.includes(x.s.parent_id));
  const totalWater = (feeders.length ? feeders : now.filter(x => x.s.kind !== 'معالجة')).reduce((n, x) => n + x.w, 0);
  const t = k => now.reduce((n, x) => n + x[k], 0);
  const monthFaults = D.faults.filter(f => ids.includes(f.station_id) && String(f.fault_date).startsWith(month));
  const openFaults = D.faults.filter(f => ids.includes(f.station_id) && !f.repair_date);
  const parts = D.parts.filter(p => ids.includes(p.station_id) && !['تم التوريد', 'تم التركيب'].includes(p.state));
  const worst = now.filter(x => x.kpm != null).sort((a, b) => b.kpm - a.kpm).slice(0, 3);

  // ----- الاستهلاك الشهري بالكميات والقيم -----
  // الأعمدة: [المفتاح، العنوان]
  const cols = [['kwh', 'الكهرباء (ك.و.س)'], ['power', 'قيمة الكهرباء (ج)'], ['liters', 'السولار (لتر)'], ['diesel', 'قيمة السولار (ج)'], ['cubic', 'مياه النظافة (م3)'], ['waterCost', 'قيمة المياه (ج)'], ['chlorine', 'الكلور (كجم)'], ['clCost', 'قيمة الكلور (ج)'], ...(admin ? [['salary', 'الرواتب (ج)']] : [])];
  const money = x => x.cost + (admin ? x.salary : 0);
  // الرواتب تشمل أيضاً العاملين غير المسكنين في محطة
  const loose = mm => admin ? emps.filter(e => !e.station_id).reduce((n, e) => n + salaryOf(sal, e.id, mm), 0) : 0;
  const tot = (list, k, mm) => list.reduce((n, x) => n + x[k], 0) + (k === 'salary' ? loose(mm) : 0);
  const usage = tbl(['المحطة', ...cols.map(c => c[1]), 'إجمالي التكلفة (ج)'], [
    ...now.map(x => [esc(x.s.name), ...cols.map(([k]) => nf(x[k])), nf(money(x))]),
    ...(loose(month) ? [['عاملون غير مسكنين', ...cols.map(([k]) => k === 'salary' ? nf(loose(month)) : '-'), nf(loose(month))]] : []),
    ['<b>الإجمالي</b>', ...cols.map(([k]) => '<b>' + nf(tot(now, k, month)) + '</b>'), '<b>' + nf(now.reduce((n, x) => n + money(x), 0) + loose(month)) + '</b>']]);
  const compare = tbl(['البند', 'شهر ' + month, 'شهر ' + before, 'التغير'], cols.map(([k, l]) => {
    const a = tot(now, k, month), b = tot(prev, k, before), c = change(a, b);
    return [l, nf(a), nf(b), c == null ? '-' : `<span dir="ltr">${c > 0 ? '+' : ''}${c.toFixed(0)}%</span>`];
  }));

  $('#out').innerHTML = printHead() + `<h3>التقرير الشهري لمؤشرات أداء محطات الصرف الصحي عن ${month}</h3>` +
    tbl(['المياه المرفوعة (م3)', 'قيمة الكهرباء (ج)', 'قيمة السولار (ج)', 'المياه والكلور (ج)', 'تكلفة التشغيل (ج)', ...(admin ? ['الرواتب (ج)', 'الإجمالي بالرواتب (ج)'] : []), 'أعطال الشهر', 'أعطال قائمة', 'قطع غيار مطلوبة'],
      [[nf(totalWater), nf(t('power')), nf(t('diesel')), nf(t('other')), nf(t('cost')), ...(admin ? [nf(tot(now, 'salary', month)), nf(t('cost') + tot(now, 'salary', month))] : []), monthFaults.length, openFaults.length, parts.length]]) +
    '<h3>الاستهلاك الشهري بالكميات والقيم</h3>' + usage +
    '<h3>مقارنة بالشهر السابق</h3>' + compare +
    `<h3>التنبيهات (${alerts.length})</h3>` + tbl(['نوع التنبيه', 'المحطة', 'التفاصيل'], alerts) +
    '<h3>مؤشرات الأداء لكل محطة</h3>' + tbl(['المحطة', 'المياه (م3)', 'كيلووات / م3', 'التغير عن السابق', 'تكلفة التشغيل (ج)', 'تكلفة تشغيل المتر (ج)'],
      now.map((x, i) => { const c = change(x.kpm, prev[i].kpm); return [esc(x.s.name), nf(x.w), num(x.kpm), c == null ? '-' : `<span dir="ltr">${c > 0 ? '+' : ''}${c.toFixed(0)}%</span>`, nf(x.cost), num(x.cpm)]; })) +
    '<h3>أعلى 3 محطات استهلاكاً للكهرباء لكل متر مكعب</h3>' + tbl(['المحطة', 'كيلووات / م3'], worst.map(x => [esc(x.s.name), num(x.kpm)])) +
    sign();
}

// ----- الرواتب (للمدير فقط): يكتب الراتب مرة ويستمر حتى يتغير -----
NAMES.salaries = 'رواتب العاملين';
// راتب الموظف في شهر معين = آخر راتب مسجل بداية من ذلك الشهر أو قبله
const salaryOf = (list, emp, month) => +(list.filter(r => r.employee_id == emp && String(r.from_month).slice(0, 7) <= month).sort((a, b) => String(b.from_month).localeCompare(a.from_month))[0]?.amount || 0);

async function salariesPage(m) {
  if (ME.role !== 'admin') return;
  const [emps, sal] = await Promise.all([all('employees'), all('salaries')]);
  m.innerHTML = `<div class="bar"><label>يسري من شهر<input type="month" id="sm" value="${new Date().toISOString().slice(0, 7)}"></label><select id="ss">${options(myStations().map(s => [s.id, s.name]), '', 'كل المحطات')}</select><button class="btn" id="see">عرض</button><button class="btn" id="ssave">حفظ الرواتب</button><button class="btn x" id="sno">إلغاء</button></div><div id="list"></div>`;
  const draw = () => {
    const month = $('#sm').value, sid = $('#ss').value;
    const rows = emps.filter(e => !sid || e.station_id == sid).sort((a, b) => (a.station_id - b.station_id) || String(a.code).localeCompare(b.code));
    $('#list').innerHTML = `<div class="w"><table><tr><th>الكود<th>الاسم<th>المحطة<th>الراتب الشهري (جنيه)</tr>${rows.map(e => { const v = salaryOf(sal, e.id, month) || ''; return `<tr><td>${esc(e.code)}<td>${esc(e.name)}<td>${esc(stName(e.station_id))}<td><input data-num data-emp="${e.id}" data-old="${v}" value="${v}">`; }).join('')}</table></div><p>إجمالي الرواتب المعروضة: ${nf(rows.reduce((n, e) => n + salaryOf(sal, e.id, month), 0))} جنيه</p>`;
  };
  let shown = false;
  $('#sm').onchange = $('#ss').onchange = () => shown && draw();
  $('#see').onclick = () => { shown = true; draw(); };
  $('#sno').onclick = () => { shown = false; $('#list').innerHTML = ''; };
  $('#ssave').onclick = async () => {
    const from_month = $('#sm').value + '-01';
    const changed = [...document.querySelectorAll('[data-emp]')].filter(x => toNumber(x.value) !== String(x.dataset.old));
    if (changed.some(x => isNaN(toNumber(x.value)))) return toast('اكتب الرواتب أرقاماً فقط');
    for (const x of changed) {
      const d = { employee_id: +x.dataset.emp, from_month, amount: +toNumber(x.value) };
      const old = sal.find(r => r.employee_id == d.employee_id && r.from_month === from_month);
      await q(old ? sb.from('salaries').update(d).eq('id', old.id) : sb.from('salaries').insert(d));
    }
    page('salaries');
  };
}
