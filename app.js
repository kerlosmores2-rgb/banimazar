// ===== البرنامج الأساسي: الدخول، القوائم، الإضافة والتعديل والحذف =====
const sb = OFFLINE ? localClient() : supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
const $ = s => document.querySelector(s);
let ME = {}, DB = { stations: [], assets: [], tariffs: [] };

// ----- أدوات مساعدة -----
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const nf = v => Number(v || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });
function toast(s) { const d = document.createElement('div'); d.textContent = s; d.style.cssText = 'position:fixed;bottom:15px;left:15px;right:15px;background:#c0392b;color:#fff;padding:10px;border-radius:8px;z-index:2000'; document.body.append(d); setTimeout(() => d.remove(), 4000); }
const saved = () => { toast('تم الحفظ ✔'); document.body.lastElementChild.style.background = '#1e8e5a'; };
async function q(p) { const { data, error } = await p;
  // انتهت جلسة الدخول: نمسحها من الجهاز ونعرض صفحة الدخول من جديد
  if (error && !OFFLINE && /JWT/i.test(error.message)) { await sb.auth.signOut({ scope: 'local' }); location.reload(); }
  if (error && /duplicate key/i.test(error.message)) { toast('مسجل من قبل لنفس المدة'); throw error; }
  if (error) { toast('تعذر التنفيذ: ' + error.message); throw error; } return data; }
async function all(t) { let out = [], a = 0, d; do { d = await q(sb.from(t).select('*').order('id').range(a, a + 999)); out = out.concat(d); a += 1000; } while (d.length === 1000); if (t === 'treatment') { const p = await all('pumping'); out = out.map(r => ({ ...r, treated_m3: treatedWater(r.station_id, String(r.month), p) || r.treated_m3 })); }
  return PRICES[t] ? out.map(r => withPrice(t, r)) : out; }
function treatedWater(plant, month, pumping) {
  const feeders = DB.stations.filter(s => s.parent_id == plant).map(s => s.id);
  return r2(pumping.filter(p => feeders.includes(p.station_id) && String(p.month).startsWith(month.slice(0, 7))).reduce((n, p) => n + +p.water, 0) * 0.999);
}
// معامل القراءة يكتب رقماً (40) أو نسبة (200/5)
function factorOf(text) {
  const [a, b] = String(text || '').replace(/[٠-٩]/g, d => d.charCodeAt(0) & 15).split(/[\/\\]/).map(x => parseFloat(x));
  return b ? a / b : a || 0;
}
// الأقسام التي لا يتكرر فيها التسجيل لنفس المدة، والخانات التي تميز كل سجل
const UNIQUE = { pumping: ['asset_id', 'month'], power: ['station_id', 'meter_no', 'month'], claims: ['station_id', 'year'], diesel: ['station_id', 'month'], water_use: ['station_id', 'month'], treatment: ['station_id', 'month'] };
const sameKey = (t, a, b) => UNIQUE[t].every(k => String(a[k]) === String(b[k]));
function withPrice(t, r) {
  const [field, item] = PRICES[t];
  if (+r[field] && !(t === 'power' && r.energy == null)) return r; // الفواتير القديمة تحسب لها قيمة الاستهلاك
  const price = +r[field] || priceAt(item, String(r.month));
  if (price == null) return r;
  const x = { ...r, [field]: price };
  CALC[t].forEach(([k, , fn]) => x[k] = fn(x));
  return x;
}
const can = k => ME.role === 'admin' || ME['can_' + k] === 'نعم';
// الصفحات التي يمكن منحها أو منعها (المباني تتبع الأصول)
const PAGES = { stations: 'بيانات المحطات', assets: 'الأصول والمباني', faults: 'الأعطال والصيانة', parts: 'قطع الغيار', inspect: 'تقارير المرور', pumping: 'المياه المرفوعة', power: 'فواتير الكهرباء', claims: 'مطالبات معامل القدرة', diesel: 'رصيد السولار', water_use: 'مياه النظافة', treatment: 'البيانات الخاصة بمحطة المعالجة', employees: 'العاملون', tariffs: 'التعريفات والأسعار', archive: 'الأرشيف', reports: 'التقارير' };
const pageOk = p => p === 'home' || ME.role === 'admin' || (p !== 'profiles' && p !== 'salaries' && (ME.pages == null || ME.pages === '*' || ME.pages.split(',').includes(p === 'buildings' ? 'assets' : p)));
const stName = id => DB.stations.find(s => s.id == id)?.name || '';
// المحطات المسموحة لهذا المستخدم
const myStations = () => DB.stations.filter(s => ME.role === 'admin' || ME.stations === '*' || String(ME.stations || '').split(',').map(x => x.trim()).includes(String(s.code)));

// ----- ملفات الأرشيف: رابط مؤقت من التخزين، ويفتح بنوعه الأصلي (صورة أو PDF) -----
async function signFiles(rows) {
  if (OFFLINE) return;
  for (const r of rows) if (r.file) r.file = (await sb.storage.from('archive').createSignedUrl(r.file, 3600)).data?.signedUrl || '';
}
function fileLink(url) {
  if (!url) return 'غير متاح';
  const local = url.startsWith('data:'), ext = local && url.startsWith('data:application/pdf') ? 'pdf' : 'jpg';
  return `<a class="btn o" href="${esc(url)}" ${local ? `download="document.${ext}"` : 'target="_blank" rel="noopener"'}>فتح</a>`;
}

// ----- عرض القيم والجداول -----
const show = (r, c) => c.t === 'st' ? stName(r[c.k]) : c.t === 'as' ? DB.assets.find(a => a.id == r[c.k])?.name : c.t === 'month' ? r[c.k]?.slice(0, 7) : r[c.k];
const columns = t => [...T[t][1], ...(CALC[t] || []).map(([k, l]) => ({ k, l, t: 'number', sum: 1 }))];
const SUM = ['discount', 'energy', 'installments', 'fees', 'fuel_cost', 'cl_cost', 'total', 'hours', 'received', 'consumed', 'claim', 'value', 'cost', 'kwh', 'water', 'amount', 'qty', 'liters', 'run_hours', 'treated_m3', 'sludge_m3', 'chlorine_kg', 'oil_liters'];
function table(t, rows, actions) {
  if (!rows.length) return '<p>لا توجد بيانات.</p>';
  const cols = columns(t).filter(c => rows.some(r => r[c.k] != null && r[c.k] !== ''));
  const cell = (r, c) => c.t === 'file' ? fileLink(r.file) : esc(show(r, c));
  return `<div class="w"><table><tr>${cols.map(c => `<th>${c.l}`).join('')}${actions ? '<th class="act">إجراء' : ''}</tr>
  ${rows.map(r => `<tr>${cols.map(c => `<td>${cell(r, c)}`).join('')}${actions ? `<td class="act">${can('edit') ? `<button class="btn" data-e="${r.id}">تعديل</button> ` : ''}${can('delete') && t !== 'profiles' ? `<button class="btn x" data-d="${r.id}">حذف</button>` : ''}` : ''}`).join('')}
  <tr>${cols.map((c, i) => `<th>${t !== 'assets' && SUM.includes(c.k) ? nf(rows.reduce((s, r) => s + +(r[c.k] || 0), 0)) : i ? '' : 'الإجمالي'}`).join('')}</table></div>`;
}

// ----- خانات الإدخال -----
const options = (list, v, first = 'اختر') => `<option value="">${first}</option>` + list.map(([a, b]) => `<option value="${esc(a)}"${a == v ? ' selected' : ''}>${esc(b)}</option>`).join('');
const NEED = ['part_name', 'qty', 'email', 'code', 'name', 'kind', 'station_id', 'category', 'month', 'fault_date', 'section', 'item'];
function input(c, v, t) {
  const need = NEED.includes(c.k) && !(t === 'assets' && c.k === 'qty') && !(t === 'archive' && c.k === 'station_id') && !(t === 'employees' && c.k === 'code') ? 'required' : '';
  const a = `name="${c.k}" ${need}`;
  let h;
  if (Array.isArray(c.t)) h = `<select ${a}>${options(c.t.map(x => [x, x]), v)}</select>`;
  else if (c.t === 'st') h = `<select ${a}>${options((c.k === 'parent_id' ? DB.stations : t === 'treatment' ? myStations().filter(s => s.kind === 'معالجة') : myStations()).map(s => [s.id, s.name]), v)}</select>`;
  else if (c.t === 'tr') h = `<select name="${c.k}" required>${v ? options([[v, v]], v) : '<option value="">اختر المحطة أولاً</option>'}</select>`;
  else if (c.t === 'as') h = `<select ${a}>${options(DB.assets.map(x => [x.id, x.name]), v)}</select>`;
  else if (c.t === 'area') h = `<textarea ${a}>${esc(v)}</textarea>`;
  else if (c.t === 'file') h = `<input type="file" name="${c.k}" accept="image/*,application/pdf">`;
  else if (c.t === 'number') h = `<input ${a} type="text" autocomplete="off" data-num value="${esc(v)}">`;
  else h = `<input ${a} type="${c.t}" step="any" value="${esc(c.t === 'month' ? v?.slice(0, 7) : v)}">`;
  return `<label data-f="${c.k}">${c.l}${h}</label>`;
}
// خانات السعر لا تظهر في النموذج، وتؤخذ من قسم التعريفات حسب الشهر
const PRICES = { power: ['price', 'كهرباء'], water_use: ['price', 'مياه'], diesel: ['price', 'سولار'], treatment: ['cl_price', 'كلور'] };
// سعر الكهرباء يظهر في النموذج ويمكن تعديله، وباقي الأسعار من التعريفات
const hiddenPrice = t => t === 'power' ? null : PRICES[t]?.[0];
function priceAt(item, month) {
  // نتجاهل المسافات واختلاف الهمزات، والسجلات التي ليس بها سعر
  const norm = v => String(v || '').trim().replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه');
  const list = DB.tariffs.filter(x => norm(x.item) === norm(item) && x.price != null && x.price !== '').sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')));
  const found = list.find(x => !x.date || x.date <= month.slice(0, 7) + '-31') || list[0];
  return found ? +found.price : null;
}

// ----- نموذج الإضافة / التعديل -----
function form(t, row = {}) {
  const box = $('#fm');
  box.innerHTML = `<form class="f">${T[t][1].filter(c => c.t !== 'auto' && c.k !== hiddenPrice(t)).map(c => input(c, row[c.k], t)).join('')}<button class="btn">حفظ</button><button type="button" class="btn x">إلغاء</button></form>`;
  const f = box.firstChild, el = f.elements;
  f.querySelector('.x').onclick = () => box.innerHTML = '';
  // إظهار خانات نوع الأصل المختار فقط
  const fit = () => { if (t !== 'assets') return; const keys = (CATS[el.category.value] || '').split(' '); f.querySelectorAll('[data-f]').forEach(l => l.hidden = !['station_id', 'category', 'name', 'status', 'specs', ...keys].includes(l.dataset.f)); f.querySelectorAll('[hidden]').forEach(l => l.style.display = 'none'); f.querySelectorAll('[data-f]:not([hidden])').forEach(l => l.style.display = ''); };
  fit();
  if (!row.id && el.month) el.month.value = new Date().toISOString().slice(0, 7);
  // التعبئة التلقائية: السعر، الكفاءة، القراءة والرصيد السابق
  // فواتير الكهرباء: محولات المحطة ومعامل القراءة من مواصفات المحول
  const transformers = () => DB.assets.filter(a => a.station_id == el.station_id.value && a.category === 'محول');
  function fillTransformers(keep) {
    const list = transformers(), sel = el.meter_no;
    sel.innerHTML = list.length || keep ? options([...new Set([...list.map(a => a.name), ...(keep ? [keep] : [])])].map(x => [x, x]), keep || (list.length === 1 ? list[0].name : '')) : '<option value="">لا يوجد محول مسجل في أصول المحطة</option>';
  }
  function fillFactor() {
    const a = transformers().find(x => x.name === el.meter_no.value), k = factorOf(a?.meter_factor);
    el.factor.value = el.meter_no.value ? k || 1 : '';
    el.factor.readOnly = false;
    if (a && !k) toast('لم يسجل معامل القراءة في مواصفات ' + a.name + '، تم اعتباره 1');
  }
  // محطة المعالجة: المياه المعالجة = الوارد من محطات الرفع × 0.999
  async function fillTreated() {
    const sid = +el.station_id.value;
    if (!sid || !el.month.value) return;
    const w = treatedWater(sid, el.month.value, await all('pumping'));
    el.treated_m3.value = w || row.treated_m3 || 0;
  }
  if (t === 'power' && row.station_id) fillTransformers(row.meter_no);
  if (t === 'treatment') { el.treated_m3.readOnly = true; if (row.id) fillTreated().then(live); }
  // سعر الكيلو الافتراضي من التعريفات حسب الشهر
  const fillPrice = () => { if (t === 'power') el.price.value = priceAt('كهرباء', el.month.value || new Date().toISOString().slice(0, 7)) ?? ''; };
  if (t === 'power' && !row.price) fillPrice();
  f.onchange = async e => {
    const n = e.target.name, sid = el.station_id?.value;
    fit();
    if (t === 'power' && n === 'station_id') { fillTransformers(); el.previous.value = ''; fillFactor(); }
    if (t === 'power' && n === 'meter_no') fillFactor();
    if (t === 'power' && n === 'month' && !row.id) fillPrice();
    if (t === 'power' && n === 'station_id' && el.meter_no.value) await previous();
    if (t === 'treatment' && ['station_id', 'month'].includes(n)) await fillTreated();
    if (n === 'station_id' && el.asset_id) el.asset_id.innerHTML = options(DB.assets.filter(a => a.station_id == sid).map(a => [a.id, a.name]));
    if (t === 'pumping' && n === 'station_id') el.efficiency.value = DB.stations.find(s => s.id == sid)?.efficiency || .7;
    if (n === 'asset_id' && el.flow_m3h) el.flow_m3h.value = DB.assets.find(a => a.id == e.target.value)?.flow_m3h ?? '';
    if (['station_id', 'month', 'meter_no'].includes(n)) await previous();
    live();
  };
  // جلب القراءة أو الرصيد السابق من آخر شهر مسجل
  async function previous() {
    const key = { power: ['previous', 'current'], water_use: ['previous', 'current'], diesel: ['opening', 'closing'], treatment: ['cl_opening', 'cl_closing'] }[t];
    const sid = el.station_id?.value;
    if (row.id || !key || !sid || !el.month.value || (t === 'power' && !el.meter_no.value)) return;
    const m = el.month.value + '-01';
    const last = (await all(t)).filter(r => r.station_id == sid && r.month < m && (!el.meter_no || !el.meter_no.value || r.meter_no === el.meter_no.value)).sort((a, b) => b.month.localeCompare(a.month))[0];
    el[key[0]].value = last?.[key[1]] ?? '';
    el[key[0]].readOnly = t !== 'power' && last?.[key[1]] != null; // أول مرة فقط يُكتب يدوياً
    if (el.meter_no && !el.meter_no.value && last) el.meter_no.value = last.meter_no;
  }
  // ملاحظة: نقرأ الخانات بـ namedItem لأن أسماء مثل item محجوزة في المتصفح
  const ctl = k => el.namedItem(k);
  // الخانات المحسوبة تظهر أثناء الإدخال (الرصيد المتبقي، الاستهلاك، القيمة)
  function live() {
    if (!CALC[t]) return;
    const d = {};
    T[t][1].forEach(c => { const x = ctl(c.k); if (x && c.t !== 'file') d[c.k] = c.t === 'number' ? +toNumber(x.value) : x.value; });
    if (PRICES[t]) { const [field, item] = PRICES[t]; d[field] = (t === 'power' ? d[field] : row[field]) || priceAt(item, String(d.month || '')) || 0; }
    CALC[t].forEach(([k, , fn]) => { const out = f.querySelector(`[data-calc="${k}"]`); if (out) out.value = nf(d[k] = fn(d)); });
  }
  if (CALC[t]) {
    f.querySelector('.x').previousElementSibling.insertAdjacentHTML('beforebegin', CALC[t].map(([k, l]) => `<label>${l}<input data-calc="${k}" readonly tabindex="-1" style="background:#cfeef3;font-weight:bold"></label>`).join(''));
    f.oninput = live;
    live();
  }
  f.onsubmit = async e => {
    e.preventDefault();
    const d = {};
    for (const c of T[t][1]) {
      if (c.t === 'file') {
        const file = ctl(c.k).files[0]; if (!file) continue;
        if (OFFLINE) d[c.k] = await new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(file); });
        else { const path = Date.now() + '.' + file.name.split('.').pop(); await q(sb.storage.from('archive').upload(path, file)); d[c.k] = path; }
        continue;
      }
      if (c.k === hiddenPrice(t) || c.t === 'auto') continue;
      const v = ctl(c.k).value;
      d[c.k] = v === '' ? null : c.t === 'month' ? v + '-01' : ['number', 'st', 'as'].includes(c.t) ? +v : v; // المحطة والأصل أرقام
    }
    if (t === 'assets') { const keys = ['station_id', 'category', 'name', 'status', 'specs', ...(CATS[d.category] || '').split(' ')]; Object.keys(d).forEach(k => { if (!keys.includes(k)) d[k] = null; }); }
    if (['power', 'water_use'].includes(t) && d.current < d.previous) return toast('القراءة الحالية أقل من السابقة');
    if (PRICES[t]) {
      const [field, item] = PRICES[t];
      DB.tariffs = await all('tariffs'); // أحدث الأسعار وقت الحفظ
      d[field] = (t === 'power' ? d[field] : row[field]) || priceAt(item, d.month);
      if (d[field] == null) toast('لم أجد سعر «' + item + '». المقروء من التعريفات: ' + (DB.tariffs.map(x => x.item + '=' + x.price).join('، ') || 'لا شيء'));
    }
    if (UNIQUE[t] && (await all(t)).some(r => r.id != row.id && sameKey(t, r, d)))
      return toast('مسجل من قبل لنفس ' + (t === 'claims' ? 'السنة' : 'الشهر') + '. عدّل السجل الموجود من الجدول.');
    (CALC[t] || []).forEach(([k, , fn]) => d[k] = fn(d));
    await q(row.id ? sb.from(t).update(d).eq('id', row.id) : sb.from(t).insert(d));
    await page(t);
    saved();
  };
  f.scrollIntoView();
}

// ----- صفحة أي قسم -----
const NAMES = { home: 'الرئيسية', reports: 'التقارير', inspect: 'تقارير المرور' };
const label = k => NAMES[k] || T[k][0];
const INSIDE = { stations: '🏭', assets: '⚙️', faults: '🔧', parts: '🔩', inspect: '📋', pumping: '💧', power: '⚡', claims: '⚠️', diesel: '🛢️', water_use: '🚰', treatment: '🧪', employees: '👷', tariffs: '💰' };
function tabs(p) {
  const group = p === 'buildings' ? 'assets' : p, side = group in INSIDE ? 'stations' : p;
  $('#tabs').innerHTML = group === 'assets' ? `<div class="bar"><button class="btn ${p === 'assets' ? '' : 'o'}" data-p="assets">الأصول</button><button class="btn ${p === 'buildings' ? '' : 'o'}" data-p="buildings">المباني</button></div>` : '';
  document.querySelectorAll('.nav-item').forEach(n => n.classList.toggle('active', n.dataset.p === (p === 'buildings' ? 'assets' : p)));
  $('#tabs').onclick = e => { const b = e.target.closest('[data-p]'); if (b) page(b.dataset.p); };
}
async function load() { [DB.stations, DB.assets, DB.tariffs] = await Promise.all([all('stations'), all('assets'), all('tariffs')]); }
async function page(p) {
  if (!pageOk(p)) p = 'home';
  tabs(p);
  $('#sidebar').classList.remove('open');
  await load();
  const m = $('#pageContent');
  $('#title').textContent = label(p);
  if (p === 'home') return home(m);
  if (p === 'reports') return reports(m);
  if (p === 'kpi') return kpiPage(m);
  if (p === 'salaries') return salariesPage(m);
  if (p === 'inspect') return inspect(m);
  if (p === 'profiles') return users(m);
  const rows = await all(p);
  if (p === 'archive') await signFiles(rows);
  const mine = myStations().map(s => s.id);
  const sections = p === 'archive' ? T.archive[1].find(c => c.k === 'section').t : null; // بالاسم وليس بالترتيب
  m.innerHTML = `<div class="bar">${can('add') && p !== 'profiles' ? '<button class="btn" id="add">➕ إضافة</button>' : ''}<select id="fs">${options(myStations().map(s => [s.id, s.name]), '', 'كل المحطات')}</select>${sections ? `<select id="sec">${options(sections.map(x => [x, x]), '', 'كل الأبواب')}</select>` : ''}<input id="find" placeholder="بحث..."><button class="btn" id="see">عرض</button><button class="btn o" id="hide">إخفاء</button></div><div id="fm"></div><div id="list"></div>`;
  const draw = () => {
    const s = $('#fs').value, c = $('#sec')?.value, w = $('#find').value.trim();
    $('#list').innerHTML = table(p, rows.filter(r => {
      const sid = p === 'stations' ? r.id : r.station_id;
      return (!sid || mine.includes(sid)) && (!s || sid == s) && (!c || r.section === c) && (!w || columns(p).some(col => String(show(r, col) ?? '').includes(w)));
    }), true);
  };
  let shown = false;
  m.querySelectorAll('.bar select,.bar input').forEach(x => x.oninput = () => shown && draw());
  $('#see').onclick = () => { shown = true; draw(); };
  $('#hide').onclick = () => { shown = false; $('#list').innerHTML = ''; };
  if ($('#add')) $('#add').onclick = () => p === 'pumping' ? pumpForm() : form(p);
  let armed;
  $('#list').onclick = async e => {
    const { e: ed, d } = e.target.dataset;
    if (ed) form(p, rows.find(r => r.id == ed));
    if (d) { if (armed !== d) { armed = d; e.target.textContent = 'تأكيد الحذف'; return; } await q(sb.from(p).delete().eq('id', d)); page(p); }
  };
}

// ----- الرئيسية -----
async function home(m) {
  m.innerHTML = '<div class="bar"><button class="btn" id="see">عرض ملخص المحطات والأعطال</button><button class="btn o" id="hide">إخفاء</button></div><div id="sum"></div>';
  $('#see').onclick = () => summary($('#sum'));
  $('#hide').onclick = () => $('#sum').innerHTML = '';
}
async function summary(m) {
  const mine = myStations().map(s => s.id), faults = (await all('faults')).filter(f => !f.repair_date && mine.includes(f.station_id));
  const card = (i, n, l) => `<div class="w" style="border:1px solid #00d4ff55;border-radius:15px;padding:16px;text-align:center"><div style="font-size:2rem">${i}</div><b style="font-size:1.6rem">${n}</b><div>${l}</div></div>`;
  m.innerHTML = `<div class="stats-grid">${!pageOk('stations') ? '' : card('🏭', mine.length, 'محطة')}${!pageOk('assets') ? '' : card('⚙️', DB.assets.filter(a => mine.includes(a.station_id)).length, 'أصل')}${!pageOk('assets') ? '' : card('🛑', DB.assets.filter(a => a.status === 'متوقف' && mine.includes(a.station_id)).length, 'أصل متوقف')}${!pageOk('faults') ? '' : card('🔧', faults.length, 'عطل قائم')}</div>${pageOk('faults') ? '<h3>الأعطال القائمة</h3>' + table('faults', faults) : ''}`;
}

// ----- صفحة الدخول -----
function loginPage() {
  document.body.classList.add('login');
  $('#pageContent').innerHTML = `<form class="f card"><label>البريد الإلكتروني<input name="email" type="email" required></label><label>كلمة المرور<input name="password" type="password" required></label><button class="btn">دخول</button>${OFFLINE ? '<small>وضع التجربة: اكتب أي بريد وكلمة مرور</small>' : ''}</form>`;
  $('#pageContent form').onsubmit = async e => { e.preventDefault(); await q(sb.auth.signInWithPassword(Object.fromEntries(new FormData(e.target)))); start(); };
}
// ----- بدء التشغيل -----
async function start() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return loginPage();
  ME = (await q(sb.from('profiles').select('*').eq('id', session.user.id)))[0];
  if (!ME) { await sb.auth.signOut(); loginPage(); return toast('هذا الحساب ليس له صلاحية، راجع مدير البرنامج'); }
  document.body.classList.remove('login');
  $('#userName').textContent = ME.email + (OFFLINE ? ' (تجربة)' : '');
  const side = { home: '🏠', kpi: '📈', stations: '🏭', archive: '🗄️', reports: '📊', salaries: '💵', profiles: '👤' };
  const names = { stations: 'المحطات', profiles: 'المستخدمون' };
  const item = (k, icon, text, cls = '') => `<div class="nav-item ${cls}" data-p="${k}"><i>${icon}</i><span>${text}</span></div>`;
  $('#nav').innerHTML = Object.keys(side).filter(k => k === 'stations' ? Object.keys(INSIDE).some(pageOk) : pageOk(k)).map(k => k === 'stations'
    ? item('toggle', side[k], 'المحطات ▾') + `<div id="sub" hidden>${Object.keys(INSIDE).filter(pageOk).map(x => item(x, INSIDE[x], x === 'stations' ? 'بيانات المحطات' : label(x), 'sub')).join('')}</div>`
    : item(k, side[k], names[k] || label(k))).join('') + item('out', '🚪', 'تسجيل الخروج');
  $('#nav').onclick = async e => {
    const n = e.target.closest('.nav-item'); if (!n) return;
    if (n.dataset.p === 'toggle') $('#sub').hidden = !$('#sub').hidden;
    else if (n.dataset.p === 'out') { await sb.auth.signOut(); location.reload(); }
    else { if (n.classList.contains('sub')) $('#sub').hidden = true; page(n.dataset.p); }
  };
  $('#menuToggle').onclick = () => $('#sidebar').classList.toggle('open');
  page('home');
}

// ----- المستخدمون: إضافة وتحديد الصلاحيات (للمدير) -----
async function users(m) {
  if (ME.role !== 'admin') return;
  const rows = await all('profiles');
  const perms = [['can_add', 'إضافة'], ['can_edit', 'تعديل'], ['can_delete', 'حذف']];
  const pageNames = r => r.role === 'admin' || r.pages == null || r.pages === '*' ? 'كل الصفحات' : r.pages.split(',').map(k => PAGES[k]).filter(Boolean).join('، ') || 'الرئيسية فقط';
  m.innerHTML = '<button class="btn" id="nu">➕ مستخدم جديد</button> <button class="btn o" id="see">عرض المستخدمين</button> <button class="btn o" id="hide">إخفاء</button><div id="fm"></div><div id="list"></div><p>المستخدم بدون أي صلاحية يكون زائراً (عرض فقط).</p>';
  $('#list').innerHTML = `<div class="w"><table><tr><th>البريد<th>الدور${perms.map(p => '<th>' + p[1]).join('')}<th>المحطات<th>الصفحات<th>إجراء${rows.map(r => `<tr><td>${esc(r.email)}<td>${r.role === 'admin' ? 'مدير' : 'مستخدم'}${perms.map(p => '<td>' + (r[p[0]] || 'لا')).join('')}<td>${esc(r.stations)}<td style="white-space:normal">${esc(pageNames(r))}<td><button class="btn" data-e="${r.id}">تعديل</button> ${r.id !== ME.id ? `<button class="btn x" data-d="${r.id}">إلغاء</button>` : ''}`).join('')}</table></div>`;
  const open = (row = {}) => {
    $('#fm').innerHTML = `<form class="f">${row.id ? '' : '<label>البريد<input name="email" type="email" required></label><label>كلمة المرور (6 أحرف على الأقل)<input name="password" type="password" minlength="6" required></label>'}<label>الدور<select name="role"><option value="user">مستخدم</option><option value="admin"${row.role === 'admin' ? ' selected' : ''}>مدير</option></select></label>${perms.map(([k, l]) => `<label>${l}<select name="${k}"><option>لا</option><option${row[k] === 'نعم' ? ' selected' : ''}>نعم</option></select></label>`).join('')}<label>أكواد محطاته (بفاصلة، * للكل)<input name="stations" value="${esc(row.stations || '')}"></label><fieldset style="grid-column:1/-1;border:1px solid #2c8fa0;border-radius:10px;padding:10px"><legend>الصفحات المسموح بها</legend><label style="flex-direction:row;gap:6px"><input type="checkbox" id="allp"> <b>كل الصفحات</b></label><div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:6px">${Object.entries(PAGES).map(([k, l]) => `<label style="flex-direction:row;gap:6px"><input type="checkbox" class="pg" value="${k}"${row.pages === '*' || String(row.pages || '').split(',').includes(k) ? ' checked' : ''}> ${l}</label>`).join('')}</div></fieldset><button class="btn">حفظ</button><button type="button" class="btn x" id="uno">إلغاء</button></form>`;
    $('#uno').onclick = () => $('#fm').innerHTML = '';
    const pgs = () => [...document.querySelectorAll('.pg')];
    $('#allp').checked = row.pages === '*';
    $('#allp').onchange = e => pgs().forEach(x => x.checked = e.target.checked);
    pgs().forEach(x => x.onchange = () => $('#allp').checked = pgs().every(y => y.checked));
    $('#fm form').onsubmit = async e => {
      e.preventDefault();
      const d = Object.fromEntries(new FormData(e.target)), { email, password } = d;
      delete d.email; delete d.password;
      d.pages = $('#allp').checked ? '*' : pgs().filter(x => x.checked).map(x => x.value).join(',');
      d.can_report = d.pages === '*' || d.pages.split(',').includes('reports') ? 'نعم' : 'لا';
      if (row.id) await q(sb.from('profiles').update(d).eq('id', row.id));
      else if (OFFLINE) await q(sb.from('profiles').insert({ ...d, email }));
      else {
        // تسجيل الدعوة أولاً، ثم إنشاء الحساب بعميل منفصل حتى لا يخرج المدير
        await q(sb.from('invites').upsert({ ...d, email: email.toLowerCase() }));
        const other = supabase.createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { persistSession: false, autoRefreshToken: false, storageKey: 'new-user' } });
        const { error } = await other.auth.signUp({ email, password });
        if (error) { await sb.from('invites').delete().eq('email', email.toLowerCase()); return toast('لم يُنشأ الحساب: ' + error.message); }
      }
      page('profiles');
    };
  };
  $('#nu').onclick = () => open();
  $('#list').hidden = true;
  $('#see').onclick = () => $('#list').hidden = false;
  $('#hide').onclick = () => $('#list').hidden = true;
  let armed;
  $('#list').onclick = async e => {
    const { e: ed, d } = e.target.dataset;
    if (ed) open(rows.find(r => r.id == ed));
    if (d) { if (armed !== d) { armed = d; e.target.textContent = 'تأكيد'; return; } await q(sb.from('profiles').delete().eq('id', d)); page('profiles'); }
  };
}

// زر الحفظ يعمل أيضاً داخل صفحات المعاينة التي تمنع إرسال النماذج
document.addEventListener('click', e => { const b = e.target.closest('form button.btn:not([type=button])'); if (!b) return; e.preventDefault(); if (b.form.reportValidity()) b.form.onsubmit({ preventDefault() {}, target: b.form }); });

// الخانات الرقمية: نترك الكتابة كما هي، ونحوّلها بعد الانتهاء (أرقام عربية وأي علامة عشرية)
const toNumber = v => v.trim()
  .replace(/[٠-٩۰-۹]/g, d => d.charCodeAt(0) & 15)
  .replace(/[٫٬،,·•۔\/\s'’.]+/g, '.');
document.addEventListener('change', e => {
  if (!e.target.matches('[data-num]')) return;
  e.target.value = toNumber(e.target.value);
  e.target.setCustomValidity(isNaN(e.target.value) ? 'اكتب رقماً فقط' : '');
}, true);

// الكيبورد العربي: زر النقطة يكتب "ز" وزر الفاصلة يكتب "و"، فنحولهما فوراً إلى علامة عشرية
document.addEventListener('input', e => {
  if (!e.target.matches('[data-num]')) return;
  const v = e.target.value.replace(/[زوظ,،٫\/]/g, '.');
  if (v !== e.target.value) e.target.value = v;
});

// بطاقات الموبايل: نضيف عنوان العمود لكل خانة، ويتولى ملف الشكل عرضها
new MutationObserver(() => document.querySelectorAll('#pageContent table:not(.cards)').forEach(t => {
  const head = t.rows[0];
  if (!head || head.cells.length < 3 || [...head.cells].some(c => c.tagName !== 'TH')) return;
  t.classList.add('cards');
  [...t.rows].slice(1).forEach(r => [...r.cells].forEach((c, i) => { if (c.colSpan === 1) c.dataset.l = head.cells[i]?.textContent || ''; }));
})).observe(document.body, { childList: true, subtree: true });

// ----- إدخال المياه المرفوعة: كل طلمبة بتصرفها وساعاتها، والإجمالي = مجموع الطلمبات -----
function pumpForm() {
  const box = $('#fm');
  box.innerHTML = `<form class="f">${input({ k: 'station_id', l: 'المحطة', t: 'st' }, '', 'pumping')}${input({ k: 'month', l: 'الشهر', t: 'month' }, new Date().toISOString().slice(0, 7), 'pumping')}${input({ k: 'efficiency', l: 'الكفاءة (0 - 1)', t: 'number' }, .7, 'pumping')}<div id="pumps" style="grid-column:1/-1">اختر المحطة لعرض طلمباتها.</div><h3 id="sumw" style="grid-column:1/-1"></h3><button class="btn">حفظ</button><button type="button" class="btn x" id="pno">إلغاء</button></form>`;
  $('#pno').onclick = () => box.innerHTML = '';
  const f = box.firstChild, el = f.elements;
  let old = [];
  const lines = () => [...f.querySelectorAll('[data-pump]')].map(x => ({ x, asset_id: +x.dataset.pump, flow_m3h: +toNumber(x.querySelector('.fl').value), hours: +toNumber(x.querySelector('.hr').value) }));
  // حساب كمية كل طلمبة والإجمالي أثناء الكتابة
  const calc = () => {
    const eff = +toNumber(el.efficiency.value);
    let sum = 0;
    lines().forEach(l => { const w = r2(l.flow_m3h * l.hours * eff) || 0; sum += w; l.x.querySelector('.wt').textContent = nf(w) + ' م3'; });
    $('#sumw').textContent = 'إجمالي المياه المرفوعة: ' + nf(sum) + ' م3';
  };
  const show = async () => {
    const sid = +el.station_id.value, month = el.month.value + '-01';
    old = (await all('pumping')).filter(r => r.station_id == sid && r.month === month);
    const pumps = DB.assets.filter(a => a.station_id == sid && a.category === 'طلمبة رئيسية');
    el.efficiency.value = old[0]?.efficiency || DB.stations.find(s => s.id == sid)?.efficiency || .7;
    $('#pumps').innerHTML = pumps.map(a => { const o = old.find(r => r.asset_id == a.id); if (o) return `<div class="bar"><b style="min-width:130px">${esc(a.name)}</b><span>مسجلة لهذا الشهر (${nf(o.hours)} ساعة)، للتعديل استخدم زر «تعديل» في الجدول.</span></div>`;
      return `<div class="bar" data-pump="${a.id}"><b style="min-width:130px">${esc(a.name)}</b><label>التصرف (م3/ساعة)<input class="fl" data-num value="${esc(o?.flow_m3h ?? a.flow_m3h ?? '')}"></label><label>ساعات التشغيل<input class="hr" data-num value="${esc(o?.hours ?? '')}"></label><b class="wt"></b></div>`; }).join('') || 'لا توجد أصول من نوع «طلمبة رئيسية» لهذه المحطة، أضفها من قسم الأصول.';
    calc();
  };
  el.station_id.onchange = show;
  el.month.onchange = show;
  f.oninput = calc;
  f.onsubmit = async e => {
    e.preventDefault();
    const eff = +toNumber(el.efficiency.value), used = lines().filter(l => l.hours > 0);
    if (!used.length) return toast('اكتب ساعات التشغيل لطلمبة واحدة على الأقل');
    if (!(eff > 0 && eff <= 1) || used.some(l => !(l.flow_m3h > 0) || l.hours > 744)) return toast('راجع التصرف والساعات (حتى 744) والكفاءة (من 0 إلى 1)');
    for (const { x, ...l } of used) {
      const d = { ...l, station_id: +el.station_id.value, month: el.month.value + '-01', efficiency: eff };
      CALC.pumping.forEach(([k, , fn]) => d[k] = fn(d));
      if ((await all('pumping')).some(r => sameKey('pumping', r, d))) return toast('هذه الطلمبة مسجلة لنفس الشهر');
      await q(sb.from('pumping').insert(d));
    }
    page('pumping');
  };
  f.scrollIntoView();
}

// قائمة اختيار المحطات تغلق عند الضغط خارجها
document.addEventListener('click', e => { if (!e.target.closest('.pick')) document.querySelectorAll('.pick[open]').forEach(d => d.open = false); });
