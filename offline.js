// ===== وضع التجربة بدون إنترنت =====
// يعمل فقط عندما لا توجد بيانات Supabase في config.js ، ويحفظ على الجهاز نفسه
const OFFLINE = SUPABASE_URL.includes('YOUR');
function localClient() {
  const today = new Date().toISOString().slice(0, 10);
  const seed = {
    profiles: [{ id: 1, email: 'مدير تجريبي', role: 'admin', stations: '*' }],
    stations: [{ id: 4, code: '20', name: 'محطة معالجة السعدية', kind: 'معالجة' }, { id: 1, code: '10', name: 'محطة رفع السلام', parent_id: 4, kind: 'رفع رئيسية', efficiency: .7 }, { id: 2, code: '3', name: 'محطة رفع 3 الحسينية', kind: 'رفع فرعية', parent_id: 3, pumps_count: 4, design_capacity: 741.6, efficiency: .7, outfall: 'محطة رفع الرحمة', service_area: 'شرق المحطة', transformers_count: 2 }, { id: 3, code: '7', name: 'محطة رفع الرحمة', parent_id: 4, kind: 'رفع رئيسية', efficiency: .7 }],
    assets: [{ id: 1, station_id: 2, category: 'طلمبة رئيسية', name: 'طلمبة 1', status: 'يعمل', flow_m3h: 370.8 }, { id: 2, station_id: 2, category: 'محول', name: 'محول 1', status: 'يعمل', kva: 500, meter_factor: '200/5' }, { id: 3, station_id: 2, category: 'محول', name: 'محول 2', status: 'متوقف', kva: 500 }, { id: 4, station_id: 1, category: 'مولد', name: 'مولد 1', status: 'يعمل', fuel_load: 25 }],
    pumping: [{ id: 1, station_id: 2, asset_id: 1, month: '2026-11-01', flow_m3h: 370.8, hours: 329, efficiency: .7, water: 85395.24 }, { id: 2, station_id: 1, month: '2026-11-01', water: 204573.6 }, { id: 3, station_id: 3, month: '2026-11-01', water: 167580 }],
    diesel: [{ id: 1, station_id: 1, month: '2026-11-01', opening: 68.75, received: 0, consumed: 25, closing: 43.75 }],
    gen_runs: [{ id: 1, station_id: 1, date: '2026-11-02', shift: 'الثانية', time_from: 6, time_to: 7, load: 'على الحمل', rate: 25, run_hours: 1, liters: 25 }],
    tariffs: [{ id: 1, item: 'كهرباء', detail: 'سعر تجريبي', price: 2, date: today }]
  };
  let DB; try { DB = JSON.parse(localStorage.bm2); } catch {} DB = DB || seed;
  Object.values(DB).flat().forEach(r => ['station_id', 'asset_id', 'parent_id'].forEach(k => { if (r[k]) r[k] = +r[k]; }));
  // ترقيم مستندات الأرشيف (أونلاين تقوم به قاعدة البيانات)
  const CODES = { 'مستندات المحطات': 'مح', 'وارد من الشركة': 'وش', 'صادر للشركة (رد)': 'صش', 'وارد من جهات خارجية': 'وخ', 'صادر لجهات خارجية': 'صخ', 'فواتير الكهرباء': 'فك' };
  const number = r => {
    const key = (CODES[r.section] || 'أر') + '-' + String(r.date || today).slice(0, 4);
    DB.counters = DB.counters || {};
    DB.counters[key] = (DB.counters[key] || 0) + 1;
    r.serial = key + '-' + String(DB.counters[key]).padStart(3, '0');
  };
  (DB.archive || []).filter(r => !r.serial).forEach(number);
  const from = t => {
    let op, val, one; const f = [];
    const q = {
      select: () => q, order: () => q, range: (a, b) => (q.r = [a, b + 1], q), single: () => (one = 1, q),
      eq: (k, v) => (f.push(x => x[k] == v), q), insert: v => (op = 'i', val = [].concat(v), q), update: v => (op = 'u', val = v, q), delete: () => (op = 'd', q),
      then(ok, no) {
        const rows = DB[t] || (DB[t] = []), hit = rows.filter(x => f.every(g => g(x)));
        if (op === 'i') val.forEach(v => { const r = { ...v, id: Math.max(0, ...rows.map(x => x.id)) + 1 }; if (t === 'archive') number(r); rows.push(r); });
        if (op === 'u') hit.forEach(x => Object.assign(x, val));
        if (op === 'd') DB[t] = rows.filter(x => !hit.includes(x));
        let error = null;
        if (op) try { localStorage.bm2 = JSON.stringify(DB); } catch { toast('مساحة المتصفح لا تكفي، الملف لن يبقى بعد إغلاق الصفحة'); }
        const data = op ? null : (q.r ? hit.slice(...q.r) : hit).map(x => ({ ...x }));
        return Promise.resolve({ data: one ? data[0] : data, error }).then(ok, no);
      }
    };
    return q;
  };
  return { from, auth: { getSession: async () => ({ data: { session: sessionStorage.in ? { user: { id: +sessionStorage.in } } : null } }), signInWithPassword: async ({ email }) => { // في التجربة: نفس بريد مستخدم مضاف = نفس صلاحياته، وأي بريد آخر = المدير
    sessionStorage.in = (DB.profiles.find(p => String(p.email).toLowerCase() === String(email).toLowerCase()) || { id: 1 }).id; return {}; }, signOut: async () => { delete sessionStorage.in; } } };
}
