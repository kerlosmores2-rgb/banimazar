// ===== البرنامج الأساسي: الدخول، القوائم، الإضافة والتعديل والحذف =====
const sb = OFFLINE ? localClient() : supabase.createClient(SUPABASE_URL, SUPABASE_KEY);
const $ = s => document.querySelector(s);
let ME = {}, DB = { stations: [], assets: [], tariffs: [] };

// ----- أدوات مساعدة -----
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const nf = v => Number(v || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });
function toast(s) { const d = document.createElement('div'); d.textContent = s; d.style.cssText = 'position:fixed;bottom:15px;left:15px;right:15px;background:#c0392b;color:#fff;padding:10px;border-radius:8px;z-index:2000'; document.body.append(d); setTimeout(() => d.remove(), 4000); }
async function q(p) { const { data, error } = await p; if (error) { toast('تعذر التنفيذ: ' + error.message); throw error; } return data; }
async function all(t) { let out = [], a = 0, d; do { d = await q(sb.from(t).select('*').order('id').range(a, a + 999)); out = out.concat(d); a += 1000; } while (d.length === 1000); return out; }
const can = k => ME.role === 'admin' || ME['can_' + k] === 'نعم';
const stName = id => DB.stations.find(s => s.id == id)?.name || '';
// المحطات المسموحة لهذا المستخدم
const myStations = () => DB.stations.filter(s => ME.role === 'admin' || ME.stations === '*' || String(ME.stations || '').split(',').map(x => x.trim()).includes(String(s.code)));

// ----- عرض القيم والجداول -----
const show = (r, c) => c.t === 'st' ? stName(r[c.k]) : c.t === 'as' ? DB.assets.find(a => a.id == r[c.k])?.name : c.t === 'month' ? r[c.k]?.slice(0, 7) : r[c.k];
const columns = t => [...T[t][1], ...(CALC[t] || []).map(([k, l]) => ({ k, l, t: 'number', sum: 1 }))];
const SUM = ['hours', 'received', 'consumed', 'claim', 'value', 'cost', 'kwh', 'water', 'amount', 'qty', 'liters', 'run_hours', 'treated_m3', 'sludge_m3', 'chlorine_kg', 'oil_liters'];
function table(t, rows, actions) {
  if (!rows.length) return '<p>لا توجد بيانات.</p>';
  const cols = columns(t).filter(c => rows.some(r => r[c.k] != null && r[c.k] !== ''));
  const cell = (r, c) => c.t === 'file' ? `<a href="${esc(r.file)}" target="_blank" download="document">فتح</a>` : esc(show(r, c));
  return `<div class="w"><table><tr>${cols.map(c => `<th>${c.l}`).join('')}${actions ? '<th class="act">إجراء' : ''}</tr>
  ${rows.map(r => `<tr>${cols.map(c => `<td>${cell(r, c)}`).join('')}${actions ? `<td class="act">${can('edit') ? `<button class="btn" data-e="${r.id}">تعديل</button> ` : ''}${can('delete') && t !== 'profiles' ? `<button class="btn x" data-d="${r.id}">حذف</button>` : ''}` : ''}`).join('')}
  <tr>${cols.map((c, i) => `<th>${t !== 'assets' && SUM.includes(c.k) ? nf(rows.reduce((s, r) => s + +(r[c.k] || 0), 0)) : i ? '' : 'الإجمالي'}`).join('')}</table></div>`;
}

// ----- خانات الإدخال -----
const options = (list, v, first = 'اختر') => `<option value="">${first}</option>` + list.map(([a, b]) => `<option value="${esc(a)}"${a == v ? ' selected' : ''}>${esc(b)}</option>`).join('');
const NEED = ['code', 'name', 'kind', 'station_id', 'category', 'month', 'fault_date', 'section', 'item'];
function input(c, v, t) {
  const need = NEED.includes(c.k) && !(t === 'archive' && c.k === 'station_id') && !(t === 'employees' && c.k === 'code') ? 'required' : '';
  const a = `name="${c.k}" ${need}`;
  let h;
  if (Array.isArray(c.t)) h = `<select ${a}>${options(c.t.map(x => [x, x]), v)}</select>`;
  else if (c.t === 'st') h = `<select ${a}>${options((c.k === 'parent_id' ? DB.stations : myStations()).map(s => [s.id, s.name]), v)}</select>`;
  else if (c.t === 'as') h = `<select ${a}>${options(DB.assets.map(x => [x.id, x.name]), v)}</select>`;
  else if (c.t === 'area') h = `<textarea ${a}>${esc(v)}</textarea>`;
  else if (c.t === 'file') h = `<input type="file" name="${c.k}" accept="image/*,application/pdf">`;
  else if (c.t === 'number') h = `<input ${a} type="text" autocomplete="off" data-num value="${esc(v)}">`;
  else h = `<input ${a} type="${c.t}" step="any" value="${esc(c.t === 'month' ? v?.slice(0, 7) : v)}">`;
  return `<label data-f="${c.k}">${c.l}${h}</label>`;
}
const price = item => DB.tariffs.filter(x => x.item === item).sort((a, b) => String(b.date).localeCompare(a.date))[0]?.price;

// ----- نموذج الإضافة / التعديل -----
function form(t, row = {}) {
  const box = $('#fm');
  box.innerHTML = `<form class="f">${T[t][1].map(c => input(c, row[c.k], t)).join('')}<button class="btn">حفظ</button><button type="button" class="btn x">إلغاء</button></form>`;
  const f = box.firstChild, el = f.elements;
  f.querySelector('.x').onclick = () => box.innerHTML = '';
  // إظهار خانات نوع الأصل المختار فقط
  const fit = () => { if (t !== 'assets') return; const keys = (CATS[el.category.value] || '').split(' '); f.querySelectorAll('[data-f]').forEach(l => l.hidden = !['station_id', 'category', 'name', 'status', 'specs', ...keys].includes(l.dataset.f)); f.querySelectorAll('[hidden]').forEach(l => l.style.display = 'none'); f.querySelectorAll('[data-f]:not([hidden])').forEach(l => l.style.display = ''); };
  fit();
  // التعبئة التلقائية: السعر، الكفاءة، القراءة والرصيد السابق
  if (!row.id && el.price && price(t === 'water_use' ? 'مياه' : 'كهرباء') && t !== 'tariffs') el.price.value = price(t === 'water_use' ? 'مياه' : 'كهرباء');
  f.onchange = async e => {
    const n = e.target.name, sid = el.station_id?.value;
    fit();
    if (n === 'station_id' && el.asset_id) el.asset_id.innerHTML = options(DB.assets.filter(a => a.station_id == sid).map(a => [a.id, a.name]));
    if (t === 'pumping' && n === 'station_id') el.efficiency.value = DB.stations.find(s => s.id == sid)?.efficiency || .7;
    if (n === 'asset_id' && el.flow_m3h) el.flow_m3h.value = DB.assets.find(a => a.id == e.target.value)?.flow_m3h ?? '';
    if (t === 'gen_runs' && ['station_id', 'load'].includes(n)) { const g = DB.assets.find(a => a.station_id == sid && a.category === 'مولد'); el.rate.value = (el.load.value === 'بدون حمل' ? g?.fuel_noload : g?.fuel_load) ?? ''; }
    if (!row.id && ['power', 'water_use', 'diesel'].includes(t) && ['station_id', 'month', 'meter_no'].includes(n) && sid && el.month.value) {
      const m = el.month.value + '-01';
      const last = (await all(t)).filter(r => r.station_id == sid && r.month < m && (!el.meter_no || r.meter_no === el.meter_no.value)).sort((a, b) => b.month.localeCompare(a.month))[0];
      if (t === 'diesel') {
        el.opening.value = last?.closing ?? '';
        el.consumed.value = r2((await all('gen_runs')).filter(r => r.station_id == sid && r.date.startsWith(el.month.value)).reduce((s, r) => s + +r.liters, 0));
      } else el.previous.value = last?.current ?? '';
    }
  };
  f.onsubmit = async e => {
    e.preventDefault();
    const d = {};
    for (const c of T[t][1]) {
      if (c.t === 'file') {
        const file = el[c.k].files[0]; if (!file) continue;
        if (OFFLINE) d[c.k] = await new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(file); });
        else { const path = Date.now() + '.' + file.name.split('.').pop(); await q(sb.storage.from('archive').upload(path, file)); d[c.k] = path; }
        continue;
      }
      const v = el[c.k].value;
      d[c.k] = v === '' ? null : c.t === 'month' ? v + '-01' : ['number', 'st', 'as'].includes(c.t) ? +v : v; // المحطة والأصل أرقام
    }
    if (t === 'assets') { const keys = ['station_id', 'category', 'name', 'status', 'specs', ...(CATS[d.category] || '').split(' ')]; Object.keys(d).forEach(k => { if (!keys.includes(k)) d[k] = null; }); }
    if (['power', 'water_use'].includes(t) && d.current < d.previous) return toast('القراءة الحالية أقل من السابقة');
    (CALC[t] || []).forEach(([k, , fn]) => d[k] = fn(d));
    await q(row.id ? sb.from(t).update(d).eq('id', row.id) : sb.from(t).insert(d));
    page(t);
  };
  f.scrollIntoView();
}

// ----- صفحة أي قسم -----
async function load() { [DB.stations, DB.assets, DB.tariffs] = await Promise.all([all('stations'), all('assets'), all('tariffs')]); }
async function page(p) {
  document.querySelectorAll('.nav-item').forEach(n => n.classList.toggle('active', n.dataset.p === p));
  $('#sidebar').classList.remove('open');
  await load();
  const m = $('#pageContent');
  $('#title').textContent = T[p]?.[0] || { home: 'الرئيسية', reports: 'التقارير', inspect: 'تقرير المرور' }[p];
  if (p === 'home') return home(m);
  if (p === 'reports') return reports(m);
  if (p === 'inspect') return inspect(m);
  const rows = await all(p);
  if (!OFFLINE && p === 'archive') for (const r of rows) if (r.file) r.file = (await sb.storage.from('archive').createSignedUrl(r.file, 3600)).data?.signedUrl;
  const mine = myStations().map(s => s.id);
  const sections = p === 'archive' ? T.archive[1][0].t : null;
  m.innerHTML = `<div class="bar">${can('add') && p !== 'profiles' ? '<button class="btn" id="add">➕ إضافة</button>' : ''}<select id="fs">${options(myStations().map(s => [s.id, s.name]), '', 'كل المحطات')}</select>${sections ? `<select id="sec">${options(sections.map(x => [x, x]), '', 'كل الأبواب')}</select>` : ''}<input id="find" placeholder="بحث..."></div><div id="fm"></div><div id="list"></div>`;
  const draw = () => {
    const s = $('#fs').value, c = $('#sec')?.value, w = $('#find').value.trim();
    $('#list').innerHTML = table(p, rows.filter(r => {
      const sid = p === 'stations' ? r.id : r.station_id;
      return (!sid || mine.includes(sid)) && (!s || sid == s) && (!c || r.section === c) && (!w || columns(p).some(col => String(show(r, col) ?? '').includes(w)));
    }), true);
  };
  m.querySelectorAll('.bar select,.bar input').forEach(x => x.oninput = draw);
  draw();
  if ($('#add')) $('#add').onclick = () => form(p);
  let armed;
  $('#list').onclick = async e => {
    const { e: ed, d } = e.target.dataset;
    if (ed) form(p, rows.find(r => r.id == ed));
    if (d) { if (armed !== d) { armed = d; e.target.textContent = 'تأكيد الحذف'; return; } await q(sb.from(p).delete().eq('id', d)); page(p); }
  };
}

// ----- الرئيسية -----
async function home(m) {
  const mine = myStations().map(s => s.id), faults = (await all('faults')).filter(f => !f.repair_date && mine.includes(f.station_id));
  const card = (i, n, l) => `<div class="w" style="border:1px solid #00d4ff55;border-radius:15px;padding:16px;text-align:center"><div style="font-size:2rem">${i}</div><b style="font-size:1.6rem">${n}</b><div>${l}</div></div>`;
  m.innerHTML = `<div class="stats-grid">${card('🏭', mine.length, 'محطة')}${card('⚙️', DB.assets.filter(a => mine.includes(a.station_id)).length, 'أصل')}${card('🛑', DB.assets.filter(a => a.status === 'متوقف' && mine.includes(a.station_id)).length, 'أصل متوقف')}${card('🔧', faults.length, 'عطل قائم')}</div><h3>الأعطال القائمة</h3>${table('faults', faults)}`;
}

// ----- بدء التشغيل -----
async function start() {
  const { data: { session } } = await sb.auth.getSession();
  if (!session) {
    $('#pageContent').innerHTML = '<form class="f"><label>البريد<input name="email" type="email" required></label><label>كلمة المرور<input name="password" type="password" required></label><button class="btn">دخول</button></form>';
    $('#pageContent form').onsubmit = async e => { e.preventDefault(); await q(sb.auth.signInWithPassword(Object.fromEntries(new FormData(e.target)))); start(); };
    return;
  }
  ME = await q(sb.from('profiles').select('*').eq('id', session.user.id).single());
  $('#userName').textContent = ME.email + (OFFLINE ? ' (تجربة بدون إنترنت)' : '');
  const icons = { home: '🏠', stations: '🏭', assets: '⚙️', buildings: '🏢', faults: '🔧', inspect: '📋', pumping: '💧', power: '⚡', claims: '⚠️', gen_runs: '🔌', diesel: '🛢️', water_use: '🚰', treatment: '🧪', employees: '👷', tariffs: '💰', archive: '🗄️', reports: '📊', profiles: '👤' };
  $('#nav').innerHTML = Object.keys(icons).filter(k => (k !== 'profiles' || ME.role === 'admin') && (k !== 'reports' || can('report'))).map(k => `<div class="nav-item" data-p="${k}"><i>${icons[k]}</i><span>${T[k]?.[0] || { home: 'الرئيسية', reports: 'التقارير', inspect: 'تقرير المرور' }[k]}</span></div>`).join('') + (OFFLINE ? '' : '<div class="nav-item" data-p="out"><i>🚪</i><span>تسجيل الخروج</span></div>');
  $('#nav').onclick = async e => { const n = e.target.closest('.nav-item'); if (!n) return; if (n.dataset.p === 'out') { await sb.auth.signOut(); location.reload(); } else page(n.dataset.p); };
  $('#menuToggle').onclick = () => $('#sidebar').classList.toggle('open');
  page('home');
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
