// ===== تعريف الجداول والخانات =====
// الصيغة: اسم_العمود:العنوان:النوع  (number رقم، date تاريخ، month شهر، area نص طويل، st محطة، as أصل، أو اختيارات مفصولة بـ |)
// لإضافة خانة جديدة أضفها هنا، وأضف عمودها في Supabase
const F = s => s.split(';').map(x => { const [k, l, t = 'text'] = x.split(':'); return { k, l, t: t.includes('|') ? t.split('|') : t }; });
const S = 'station_id:المحطة:st;';

// أنواع الأصول، ولكل نوع خاناته الخاصة فقط
const PUMP = 'brand pump_type flow_m3h head_m suction_mm delivery_mm suction_valve_mm delivery_valve_mm motor_brand power power_unit voltage current_a pf rpm run_note';
const MOTOR = 'brand power power_unit voltage current_a pf rpm';
const BASIN = 'capacity_m3 dimensions gearbox motor_brand power power_unit gear_oil_state gear_oil_liters valves wheels scrapers';
const CATS = {
  'طلمبة رئيسية': PUMP, 'طلمبة حبس جلندات': PUMP, 'غاطس كسح': PUMP, 'طلمبة نزح': PUMP, 'محرك': MOTOR, 'مروحة تهوية': MOTOR,
  'محول': 'brand kva voltage meter_factor oil_change_date next_oil_date oil_liters',
  'مولد': 'brand motor_brand gen_type kva voltage fuel_load fuel_noload oil_change_date next_oil_date oil_liters',
  'لوحة تحكم': 'brand voltage current_a', 'لوحة أوتوماتيك': 'brand voltage current_a', 'لوحة تحسين معامل القدرة': 'brand voltage kvar pf', 'لوحة إنارة': 'brand voltage current_a', 'ونش': 'brand load_ton power power_unit',
  'مصافي ميكانيكية': MOTOR, 'طلمبة رمال': PUMP, 'عربة رمال وشحوم وزيوت': MOTOR,
  'حوض ترسيب ابتدائي': BASIN, 'حوض ترسيب نهائي': BASIN, 'طلمبة حمأة': PUMP, 'طلمبة تصافي': PUMP, 'قلاب سكنر': MOTOR, 'طلمبة مياه معادة': PUMP,
  'مرشح زلطي': 'capacity_m3 dimensions bearing_no media_layers grease arms', 'بوستر كلور': PUMP, 'سخان كلور': MOTOR, 'منظومة كلور': 'brand', 'غرفة إعدام الكلور': 'brand', 'أسطوانات كلور': 'qty capacity_kg', 'جهاز ألترا سونيك': 'exists_state us_type maker', 'أخرى': 'brand power power_unit'
};
const ASSET_EXTRA = 'exists_state:الجهاز:موجود|غير موجود;us_type:نوع جهاز الألترا سونيك;maker:الصناعة;brand:الماركة;motor_brand:ماركة المحرك (الديزل للمولد);pump_type:نوع الطلمبة:غاطس مبتل|غاطس جاف|عامود كردان|كلوز كوبلد;gen_type:نوع المولد;flow_m3h:التصرف (م3/ساعة):number;head_m:الرفع (متر):number;suction_mm:قطر السحب (مم):number;delivery_mm:قطر الطرد (مم):number;suction_valve_mm:محبس السحب (مم):number;delivery_valve_mm:محبس الطرد (مم):number;power:القدرة:number;power_unit:وحدة القدرة:ك.وات|حصان;voltage:الجهد (فولت):220|380|400|3300|6600|11000;current_a:التيار (أمبير):number;pf:معامل القدرة:number;rpm:السرعة (لفة/دقيقة):number;run_note:ملاحظات التشغيل;kva:القدرة (ك.ف.أ):number;kvar:القدرة (ك.فار):number;meter_factor:معامل القراءة (..../....);fuel_load:سولار على الحمل (لتر/ساعة):number;fuel_noload:سولار بدون حمل (لتر/ساعة):number;oil_change_date:آخر تغيير زيت:date;next_oil_date:التغيير القادم:date;oil_liters:كمية الزيت (لتر):number;load_ton:الحمولة (طن):number;capacity_m3:السعة (م3):number;dimensions:الأبعاد (متر);gearbox:بيانات الجيربوكس;gear_oil_state:حالة زيت الجيربوكس;gear_oil_liters:سعة زيت الجيربوكس (لتر):number;valves:المحابس السريعة والبطيئة;wheels:العجل;scrapers:الكاسحات السفلية;bearing_no:أرقام البلي;media_layers:الطبقات الزلطية;grease:المشاحم;arms:الأذرع;qty:العدد:number;capacity_kg:سعة الأسطوانة (كجم):number';

// فئات الوظائف: لإضافة وظيفة جديدة اكتبها داخل فئتها
const JOB_GROUPS = {
  'المهندسون': ['مهندس', 'مهندس كهرباء', 'مهندس ميكانيكا', 'مهندس مدني', 'مهندس معماري', 'مهندس اتصالات', 'مهندس ميكاترونكس', 'مهندس كيمياء'],
  'الفنيون': ['فني'],
  'الكيميائيون': ['كيميائي'],
  'الإداريون': ['مدير', 'رئيس محطة', 'إداري', 'كاتب', 'مدخل بيانات', 'سكرتير تنفيذي', 'أمين مخزن', 'مسئول بصمة'],
  'العمال والحرفيون': ['عامل', 'عامل تشغيل', 'عامل خدمة', 'عامل شبكات', 'عامل حفر', 'سباك'],
  'السائقون': ['سائق']
};

const T = {
  stations: ['المحطات', F('code:كود المحطة;name:اسم المحطة;manager:اسم مدير المحطة;kind:نوع المحطة:معالجة|رفع رئيسية|رفع فرعية;parent_id:تصب في محطة:st;pumps_count:عدد الطلمبات:number;pumps_type:نوع الطلمبات:غاطس مبتل|غاطس جاف|عامود كردان|كلوز كوبلد|مختلط;design_capacity:الطاقة التصميمية (م3/ساعة):number;efficiency:الكفاءة (0 - 1):number;transformers_count:عدد المحولات:number;area_m2:مساحة المحطة (م2):number;wet_well_area:مساحة البيارة (م2):number;force_length:طول خط الطرد (متر):number;force_dia:قطر خط الطرد (مم):number;force_type:نوع خط الطرد;outfall:اسم المصب;service_area:منطقة الخدمة;network_length:طول الشبكة (متر):number')],
  assets: ['الأصول', F(S + 'category:نوع الأصل:' + Object.keys(CATS).join('|') + ';name:اسم الأصل (مثال محول 1);status:الحالة:يعمل|متوقف|يعمل بكفاءة منخفضة|تحت الإصلاح;' + ASSET_EXTRA + ';specs:مواصفات فنية أخرى:area')],
  buildings: ['المباني', F(S + 'name:اسم المبنى;type:نوع المبنى;area_m2:المساحة (م2):number')],
  faults: ['الأعطال والصيانة', F(S + 'asset_id:الأصل:as;fault_date:تاريخ العطل:date;cause:سبب العطل:area;is_working:حالة الأصل:متوقف|يعمل;action:الإجراء الفوري:area;repair:ما تم في الإصلاح:area;parts:قطع الغيار المستخدمة:area;cost:تكلفة الإصلاح (جنيه):number;repair_date:تاريخ الإصلاح (فارغ = عطل قائم):date')],
  parts: ['قطع الغيار المطلوبة', F(S + 'asset_id:الأصل:as;part_name:اسم قطعة الغيار;part_no:رقم / مقاس القطعة;qty:الكمية:number;unit:الوحدة:قطعة|طقم|متر|لتر|كجم;priority:الأولوية:عاجل|عادي;request_date:تاريخ الطلب:date;reason:سبب الطلب:area;state:حالة الطلب:مطلوب|تم رفع المذكرة|تم التوريد|تم التركيب;price:سعر الوحدة (جنيه):number;supply_date:تاريخ التوريد:date;notes:ملاحظات:area')],
  pumping: ['المياه المرفوعة', F(S + 'asset_id:الطلمبة:as;month:الشهر:month;flow_m3h:التصرف (م3/ساعة):number;hours:ساعات التشغيل:number;efficiency:الكفاءة:number')],
  power: ['فواتير الكهرباء', F(S + 'meter_no:رقم المحول:tr;month:الشهر:month;previous:القراءة السابقة (ك.و.س):number;current:القراءة الحالية (ك.و.س):number;factor:معامل القراءة:number;installments:أقساط وتسويات (جنيه):number;fees:رسوم ودمغات (جنيه):number;discount:خصم من المستحق (جنيه):number;price:سعر الكيلو (جنيه):number')],
  claims: ['مطالبات معامل القدرة', F(S + 'year:السنة:number;annual_kwh:الاستهلاك السنوي (ك.و.س):number;annual_value:قيمته (جنيه):number;pf:معامل القدرة الحالي (مثال 0.85):number;claim:قيمة المطالبة (جنيه):number')],
  diesel: ['رصيد السولار', F(S + 'month:الشهر:month;opening:رصيد أول الشهر (لتر):number;received:الوارد/المنصرف (لتر):number;received_date:تاريخ الصرف:date;consumed:المستهلك (لتر):number;price:سعر لتر السولار (جنيه):number;oil_liters:زيت مستهلك (لتر):number;grease_kg:شحم مستهلك (كجم):number')],
  water_use: ['مياه النظافة', F(S + 'month:الشهر:month;previous:القراءة السابقة (م3):number;current:القراءة الحالية (م3):number;price:سعر المتر (جنيه):number')],
  treatment: ['البيانات الخاصة بمحطة المعالجة', F(S + 'month:الشهر:month;treated_m3:المياه المعالجة (م3):number;sludge_m3:كمية الحمأة (م3):number;cl_opening:رصيد الكلور السابق (كجم):number;cl_received:الوارد من الكلور (كجم):number;chlorine_kg:المستهلك من الكلور (كجم):number;cl_price:سعر كجم الكلور (جنيه):number')],
  employees: ['العاملون', F(S + 'code:كود العامل;name:الاسم;phone:رقم التواصل;job:الوظيفة:' + Object.values(JOB_GROUPS).flat().join('|') + ';grade:الدرجة الوظيفية;contract:التعاقد:أساسي|متعاقد;state:الحالة:في الخدمة|إجازة;qualification:المؤهل:بكالوريوس هندسة|بكالوريوس علوم|ليسانس|فني تعليم متوسط|دبلوم كهرباء|دبلوم ميكانيكا|دبلوم تبريد وتكييف|دبلوم سيارات|دبلوم زخرفة|دبلوم تشغيل|الإعدادية|الابتدائية|محو أمية')],
  tariffs: ['التعريفات والأسعار', F('item:البند:كلور|كهرباء|مياه|سولار|زيت|شحم|قطع غيار;detail:البيان;price:السعر (جنيه):number;date:يسري من:date')],
  archive: ['الأرشيف', F('serial:رقم الأرشيف:auto;section:باب الأرشيف:مستندات المحطات|وارد من الشركة|صادر للشركة (رد)|وارد من جهات خارجية|صادر لجهات خارجية|فواتير الكهرباء;station_id:المحطة (إن وجدت):st;number:رقم المستند / الفاتورة;date:التاريخ:date;subject:الموضوع;reply_to:رد على رقم;meter_no:رقم المحول (للفواتير);bill_month:شهر الفاتورة:month;kwh:استهلاك الفاتورة (ك.و.س):number;value:قيمة الفاتورة (جنيه):number;file:صورة أو PDF:file')],
  profiles: ['المستخدمون والصلاحيات', F('email:البريد:text;role:الدور:admin|user;can_add:إضافة:نعم|لا;can_edit:تعديل:نعم|لا;can_delete:حذف:نعم|لا;can_report:تقارير:نعم|لا;stations:أكواد محطاته (بفاصلة، * للكل)')]
};

// خانات محسوبة تلقائياً: [العمود، العنوان، المعادلة]
const r2 = n => Math.round(n * 100) / 100;
const CALC = {
  parts: [['total', 'الإجمالي (جنيه)', r => r2((r.qty || 0) * (r.price || 0))]],
  treatment: [['cl_closing', 'رصيد الكلور المتبقي (كجم)', r => r2(+r.cl_opening + +r.cl_received - r.chlorine_kg)], ['cl_cost', 'تكلفة الكلور (جنيه)', r => r2(r.chlorine_kg * (r.cl_price || 0))]],
  pumping: [['water', 'المياه المرفوعة (م3)', r => r2(r.flow_m3h * r.hours * r.efficiency)]],
  power: [['kwh', 'المستهلك (ك.و.س)', r => r2((r.current - r.previous) * (r.factor || 1))], ['energy', 'قيمة الاستهلاك (جنيه)', r => r2((r.current - r.previous) * (r.factor || 1) * (r.price || 0))], ['amount', 'إجمالي الفاتورة (جنيه)', r => r2((r.current - r.previous) * (r.factor || 1) * (r.price || 0) + +(r.installments || 0) + +(r.fees || 0) - +(r.discount || 0))]],
  water_use: [['qty', 'الاستهلاك (م3)', r => r2(r.current - r.previous)], ['amount', 'القيمة (جنيه)', r => r2((r.current - r.previous) * (r.price || 0))]],
  claims: [['diff', 'فرق المعامل عن 0.92', r => r2(Math.max(0, .92 - r.pf))]],
  diesel: [['fuel_cost', 'قيمة السولار المستهلك (جنيه)', r => r2((r.consumed || 0) * (r.price || 0))], ['closing', 'الباقي (لتر)', r => r2(+r.opening + +r.received - r.consumed)]]
};
