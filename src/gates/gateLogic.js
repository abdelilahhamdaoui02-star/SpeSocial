// منطق بوابتي «التواصل مع الأولياء» و«المتابعة وتتبع الحالات» — دوال نقية (لا DOM ولا window ولا مخزن).
// منقول من mkGate / pgPrintReportInner / معالج الاستيراد / updateFollowBadge في script-10.js.
// النسخة القديمة المجمَّدة في tests/fixtures/pg.step10.js، ويقارن بها tests/gates.parity.test.js.

// ── التهريب: القديم يستعمل دالتين مختلفتين، ونحافظ على الفرق حرفياً ──
// _esc: خلايا الجدول على الشاشة (تهرّب علامة الاقتباس المزدوجة أيضاً)
export const esc = (v) => String(v == null ? '' : v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// iEsc: صفحة المعاينة والطباعة (لا تهرّب علامة الاقتباس)
export const iEsc = (t) => String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export const RES = ['لم يتم الاتصال بعد', 'تم الرد', 'لم يرد', 'رقم خاطئ / خارج الخدمة', 'طلب معاودة الاتصال', 'وعد بالحضور'];

export const DONE_STATUS = 'تمت المعالجة';
export const NO_RECORDS_TEXT = 'لا توجد سجلات.';

// ── تعريف البوابات الثلاث (منقول حرفياً من initParents / initFollowup) ──
// tool: معرّف البوابة في openTool؛ box: بادئة معرّفات الحقول (pgCalls_name …) وعليها يعتمد الإكمال التلقائي القديم acSetup
export const GATES = {
  calls: {
    id: 'calls', tool: 'parents',
    box: 'pgCalls', key: 'parentCalls', req: 'name', ac: { nameId: 'pgCalls_name', massarId: 'pgCalls_massar', levelId: 'pgCalls_cls', schoolId: 'pgCalls_school', phoneId: 'pgCalls_phone', }, imp: 1,
    file: 'الاتصال-بالأولياء', print: 'سجل الاتصال الهاتفي بأولياء الأمور', title: '📞 سجل الاتصال الهاتفي بأولياء الأمور',
    fields: [
      { k: 'name', l: 'اسم التلميذ' }, { k: 'massar', l: 'رقم المسار' }, { k: 'cls', l: 'القسم' }, { k: 'school', l: 'المؤسسة' }, { k: 'phone', l: 'هاتف ولي الأمر', t: 'tel' }, { k: 'time', l: 'وقت الاتصال', t: 'time' },
      { k: 'result', l: 'نتيجة الاتصال', opts: RES }, { k: 'date', l: 'تاريخ الاتصال', t: 'date' }, { k: 'notes', l: 'ملاحظات', t: 'area', wide: 1 },
    ],
  },
  meet: {
    id: 'meet', tool: 'parents',
    box: 'pgMeet', key: 'parentMeetings', req: 'student', ac: { nameId: 'pgMeet_student', levelId: 'pgMeet_cls' },
    file: 'مقابلات-الأولياء', print: 'سجل مقابلات أولياء الأمور', title: '🤝 مقابلة مع ولي أمر',
    fields: [
      { k: 'student', l: 'الاسم الكامل للتلميذ' }, { k: 'cls', l: 'القسم' }, { k: 'parent', l: 'الاسم الكامل لولي الأمر' }, { k: 'cin', l: 'رقم البطاقة الوطنية' },
      { k: 'job', l: 'المهنة' }, { k: 'date', l: 'تاريخ المقابلة', t: 'date' }, { k: 'subject', l: 'موضوع المقابلة', t: 'area', wide: 1 },
    ],
  },
  fu: {
    id: 'fu', tool: 'followup',
    box: 'pgFu', key: 'followUp', req: 'name', ac: { nameId: 'pgFu_name', massarId: 'pgFu_massar', levelId: 'pgFu_cls' },
    file: 'سجل-المتابعة', print: 'سجل المتابعة وتتبع الحالات', title: '🔔 تتبع الحالات',
    fields: [
      { k: 'name', l: 'اسم التلميذ' }, { k: 'massar', l: 'رقم المسار' }, { k: 'cls', l: 'القسم' },
      { k: 'status', l: 'الحالة', opts: ['قيد المتابعة', 'تعثر / يستدعي تدخلًا', 'تحسن', DONE_STATUS], badge: 1 },
      { k: 'date', l: 'تاريخ المتابعة', t: 'date' }, { k: 'note', l: 'ملاحظة المتابعة', t: 'area', wide: 1 },
    ],
  },
};

// ── «سجل الحالات الاجتماعية والصحية»: قسمان (اجتماعي / صحي) بجدولين وبمجموعتين منفصلتين ──
// خارج GATES عمداً: GATES تُقارَن اختبارياً حرفاً بحرف بالكود القديم المجمَّد، وهاتان البوابتان جديدتان لا نظير لهما فيه.
// نفس آلية GateTable (استمارة + جدول + بحث + Excel + طباعة)، ومجموعتاهما socialCases وhealthCases تُحفظان في Firebase كباقي المجموعات.
export const FILE_STATUS = ['مفتوح', 'قيد المتابعة', 'مغلق'];
export const SOCIAL_FAMILY = ['مستقرة', 'طلاق', 'انفصال', 'أرملة', 'أرمل', 'يتيم الأب', 'يتيم الأم', 'يتيم الأبوين', 'متبنّى', 'تحت الكفالة', 'غير ذلك'];
export const SOCIAL_HOUSING = ['عصري', 'شقة', 'تقليدي', 'سكن هش / صفيحي', 'سكن قروي', 'مشترك مع أسرة أخرى', 'غير ذلك'];
export const HEALTH_KINDS = ['مرض مزمن', 'إعاقة', 'ضعف البصر', 'ضعف السمع', 'حساسية', 'اضطراب نفسي / سلوكي', 'صعوبات في النطق', 'غير ذلك'];
export const HEALTH_FOLLOW = ['يتابع مع طبيب', 'لا يتابع', 'متوقف عن المتابعة'];
// اقتراحات الوصف المختصر (تظهر عند الكتابة، والكتابة الحرة مسموحة)
export const HEALTH_SUGGEST = ['داء السكري', 'الربو', 'الصرع', 'أمراض القلب', 'فقر الدم', 'حساسية غذائية', 'حساسية موسمية', 'قصر النظر', 'ضعف السمع الجزئي', 'اضطراب فرط الحركة وتشتت الانتباه', 'إعاقة حركية', 'يحتاج إلى نظارات طبية'];

// بيانات التلميذ المشتركة بين القسمين؛ phoneId يملأ هاتف التلميذ من لائحة التلاميذ عند اختيار الاسم
const STUDENT_FIELDS = () => [{ k: 'name', l: 'اسم التلميذ(ة)' }, { k: 'level', l: 'المستوى' }, { k: 'cls', l: 'القسم' }, { k: 'massar', l: 'رقم المسار' }];

// ولي الأمر في الجدول: الاسم المكتوب في «ولي الأمر» إن وُجد، وإلا الأب، وإلا الأم (إذا وُجد الأب والأم يُكتفى بالأب)
export const guardianName = (r) => [r.guardian, r.father, r.mother].map((x) => String(x || '').trim()).find(Boolean) || '';

export const SOCIAL_GATE = {
  id: 'social', tool: 'social',
  box: 'pgSocial', key: 'socialCases', req: 'name', ac: { nameId: 'pgSocial_name', massarId: 'pgSocial_massar', levelId: 'pgSocial_cls', phoneId: 'pgSocial_phone' },
  file: 'سجل-الحالات-الاجتماعية', print: 'سجل الحالات الاجتماعية', title: '🏠 الحالات الاجتماعية',
  fields: [
    { k: 'date', l: 'تاريخ تسجيل الحالة', t: 'date' },
    ...STUDENT_FIELDS().filter((f) => f.k !== 'level'), // القسم الاجتماعي بلا «المستوى»
    { k: 'phone', l: 'رقم الهاتف', t: 'tel' },
    { k: 'guardian', l: 'ولي الأمر (إن كان غير الأبوين)' }, { k: 'father', l: 'اسم الأب' }, { k: 'fatherJob', l: 'مهنة الأب' }, { k: 'mother', l: 'اسم الأم' }, { k: 'motherJob', l: 'مهنة الأم' },
    { k: 'family', l: 'الوضعية الأسرية', opts: SOCIAL_FAMILY }, { k: 'siblings', l: 'عدد الإخوة', t: 'number' },
    { k: 'address', l: 'عنوان المنزل' }, { k: 'housing', l: 'نوع السكن', sugg: SOCIAL_HOUSING }, // اقتراحات مع إمكانية الكتابة الحرة
    { k: 'notes', l: 'ملاحظات', t: 'area', wide: 1 },
  ],
  // جدول السجل والطباعة: التاريخ، الاسم الكامل للتلميذ، القسم، ولي الأمر، الوضعية الأسرية، ملاحظات
  columns: [
    { k: 'date', l: 'التاريخ' }, { k: 'name', l: 'الاسم الكامل للتلميذ' }, { k: 'cls', l: 'القسم' },
    { k: 'guardianName', l: 'اسم ولي الأمر', get: (r) => guardianName(r) }, { k: 'family', l: 'الوضعية الأسرية' }, { k: 'notes', l: 'ملاحظات' },
  ],
};

// ملاحظات السجل الصحي: تُركَّب من وصف الحالة والعلاج/المتابعة (لا تُدخَل يدوياً)
export const healthNotes = (r) => [r.desc, r.follow].map((x) => String(x || '').trim()).filter(Boolean).join(' — ');

export const HEALTH_GATE = {
  id: 'health', tool: 'social',
  box: 'pgHealth', key: 'healthCases', req: 'name', ac: { nameId: 'pgHealth_name', massarId: 'pgHealth_massar', levelId: 'pgHealth_cls' },
  file: 'سجل-الحالات-الصحية', print: 'سجل الحالات الصحية', title: '🩺 الحالات الصحية',
  fields: [
    { k: 'date', l: 'تاريخ تسجيل الحالة', t: 'date' },
    ...STUDENT_FIELDS().filter((f) => f.k !== 'level'), // القسم الصحي بلا «المستوى»
    { k: 'kind', l: 'نوع الحالة', sugg: HEALTH_KINDS }, // اقتراحات مع إمكانية الكتابة الحرة
    { k: 'follow', l: 'العلاج / المتابعة الطبية', opts: HEALTH_FOLLOW, badge: 1 },
    { k: 'status', l: 'حالة الملف', opts: FILE_STATUS, badge: 1 },
    { k: 'desc', l: 'وصف مختصر للحالة', wide: 1, sugg: HEALTH_SUGGEST },
  ],
  // جدول السجل والطباعة: التاريخ، اسم التلميذ، القسم، نوع الحالة، ملاحظات (تُنتَج تلقائياً من ملخص الحالة)
  columns: [
    { k: 'date', l: 'التاريخ' }, { k: 'name', l: 'اسم التلميذ' }, { k: 'cls', l: 'القسم' }, { k: 'kind', l: 'نوع الحالة' },
    { k: 'notes', l: 'ملاحظات', get: (r) => healthNotes(r) },
  ],
};

// ── «سجل السلوكات»: استمارة + جدول + بحث + تصفية بالشهر + Excel + طباعة (نفس آلية GateTable) ──
// خارج GATES عمداً (كالحالات الاجتماعية): لا نظير له في الكود القديم المجمَّد. المجموعة behaviorLog تُحفظ في Firebase كباقي المجموعات.
export const BEHAVIOR_KINDS = [
  'عراك أو دفع زميل', 'ألفاظ مسيئة أو شتم', 'سخرية أو تنمر على زميل', 'رفع الصوت أو مشادة كلامية', 'عدم احترام الأستاذ أو الإدارة',
  'عدم الامتثال للتوجيهات', 'تأخر عن الدخول بعد الرنين', 'التواجد خارج القسم أثناء الحصة', 'تشويش أثناء الدرس', 'استعمال الهاتف داخل المؤسسة',
  'إتلاف ممتلكات أو تخريب', 'غش أو محاولة غش', 'عزلة عن الأقران', 'محاولة الخروج من المؤسسة', 'حيازة أو استعمال مواد ممنوعة', 'غير ذلك',
];
// الإجراءات المقترحة: تُضاف بنقرة إلى خانة «الإجراءات المتخذة» ويمكن تعديل النص بحرية
export const BEHAVIOR_ACTIONS = [
  'حضور ولي الأمر وتوقيع التزام', 'عقد مقابلة فردية مع التلميذ', 'تقديم تنبيه للتلميذ', 'الاتصال هاتفياً بولي الأمر', 'استدعاء ولي الأمر لمقابلة',
  'جلسة وساطة بين الطرفين', 'إشعار الحراسة العامة والمدير', 'إحالة التلميذ على خلية اليقظة', 'إحالة التلميذ على المستشار في التوجيه',
  'تكليف التلميذ بعمل تربوي أو خدمة داخل المؤسسة', 'عقد تعاقد سلوكي مع التلميذ', 'التتبع الأسبوعي لسلوك التلميذ', 'إخبار الأستاذ المسؤول عن القسم',
  'اقتراح عرض الحالة على المجلس التربوي', 'الإحالة على المختص النفسي أو الاجتماعي',
];

export const BEHAVIOR_GATE = {
  id: 'behlog', tool: 'behavior',
  box: 'pgBeh', key: 'behaviorLog', req: 'name', monthField: 'date', classField: 'cls', sortBy: 'date',
  ac: { nameId: 'pgBeh_name', massarId: 'pgBeh_massar', levelId: 'pgBeh_cls' },
  file: 'سجل-السلوكات', print: 'سجل السلوكات', title: '📒 تسجيل سلوك',
  fields: [
    { k: 'date', l: 'تاريخ السلوك', t: 'date' },
    { k: 'name', l: 'اسم التلميذ(ة)' }, { k: 'cls', l: 'القسم' }, { k: 'massar', l: 'رقم مسار' },
    { k: 'kind', l: 'نوع السلوك', sugg: BEHAVIOR_KINDS }, // اقتراحات مع إمكانية الكتابة الحرة
    { k: 'desc', l: 'وصف السلوك', t: 'area', wide: 1 },
    { k: 'actions', l: 'الإجراءات المتخذة', t: 'area', wide: 1, chips: BEHAVIOR_ACTIONS, chipsLabel: '💡 الإجراءات المقترحة (انقر لإضافتها)' },
  ],
  columns: [
    { k: 'date', l: 'التاريخ' }, { k: 'name', l: 'اسم التلميذ' }, { k: 'cls', l: 'القسم' }, { k: 'massar', l: 'رقم مسار' },
    { k: 'kind', l: 'نوع السلوك' }, { k: 'desc', l: 'وصف السلوك' }, { k: 'actions', l: 'الإجراءات المتخذة' },
  ],
};

// إضافة إجراء مقترح إلى نص الخانة: سطر جديد لكل إجراء، ولا يتكرر الإجراء نفسه
export function appendAction(current, action) {
  const cur = String(current || '');
  if (!action) return cur;
  if (cur.split('\n').some((l) => l.replace(/^[-•]\s*/, '').trim() === action)) return cur;
  return (cur.trim() ? cur.replace(/\s+$/, '') + '\n' : '') + '- ' + action;
}

// ── البحث ──
// القديم يطابق على JSON.stringify(السجل كله): فيطابق أسماء الحقول والمعرّف أيضاً، لا القيم فقط. نبقي ذلك كما هو.
export const matchesQuery = (row, q) => !q || JSON.stringify(row).indexOf(q) !== -1;
export const filterRows = (rows, q) => rows.filter((r) => matchesQuery(r, q));

// ── الجدول ──
// رقم لون الشارة: موقع القيمة في خيارات الحقل، والقيمة المجهولة تأخذ الأول، ثم باقي القسمة على 4
export const badgeIndex = (field, value) => Math.max(field.opts.indexOf(value), 0) % 4;

// نموذج الجدول: كل صف { id, n, cells:[{text, badge}] } — n ترقيم الصفوف بعد التصفية (يبدأ من 1)
// أعمدة الجدول: gate.columns إن وُجدت (مجموعة جزئية أو بأعمدة محسوبة get(row)) وإلا كل حقول الاستمارة
export const columnsOf = (gate) => gate.columns || gate.fields;
export const cellValue = (col, row) => (col.get ? col.get(row) : row[col.k]);

// ترتيب تصاعدي (الأقدم أولاً) حسب gate.sortBy إن وُجد؛ ثابت (stable) فتبقى الصفوف المتساوية بترتيب إدخالها، والفارغ في الآخر
export function sortRows(gate, rows) {
  const k = gate && gate.sortBy;
  if (!k) return rows;
  return rows.map((r, i) => [r, i]).sort(([a, i], [b, j]) => {
    const x = String(a[k] || ''); const y = String(b[k] || '');
    if (x === y) return i - j;
    if (!x) return 1;
    if (!y) return -1;
    return x < y ? -1 : 1;
  }).map(([r]) => r);
}

export function tableModel(gate, rows, q) {
  return filterRows(rows, q).map((r, i) => ({
    id: r.id,
    n: i + 1,
    cells: columnsOf(gate).map((f) => {
      const v = cellValue(f, r) || '';
      return { text: String(v), badge: f.badge ? badgeIndex(f, v) : null };
    }),
  }));
}

// ── الاستمارة ──
// القيم الابتدائية بعد «إلغاء» أو الحفظ: تاريخ اليوم للتواريخ، وأول خيار للقوائم، وفارغ لغير ذلك
// (القديم يحسب تاريخ اليوم بـ toISOString أي بالتوقيت العالمي UTC؛ نبقي ذلك)
export function defaultValues(gate, now = new Date()) {
  const out = {};
  for (const f of gate.fields) out[f.k] = f.t === 'date' ? now.toISOString().slice(0, 10) : (f.opts ? f.opts[0] : '');
  return out;
}

// قيم الاستمارة عند التعديل
export function editValues(gate, row) {
  const out = {};
  for (const f of gate.fields) out[f.k] = row[f.k] || '';
  return out;
}

// قراءة المسودة من الحقول مع قصّ الفراغات
export function readDraft(gate, getValue) {
  const d = {};
  for (const f of gate.fields) d[f.k] = String(getValue(f.k)).trim();
  return d;
}

// null إن كانت المسودة صالحة، وإلا نص التنبيه
export function validateDraft(gate, d) {
  if (d[gate.req]) return null;
  return '⚠️ الحقل «' + gate.fields.find((f) => f.k === gate.req).l + '» إجباري.';
}

export const makeRecordId = () => Date.now() + '' + Math.floor(Math.random() * 99);

// حفظ مسودة: تعديل في مكانه إن وُجد editId، وإلا سجل جديد في أول القائمة. تُعيد مصفوفة جديدة ولا تعدّل المدخلة.
export function saveRows(rows, draft, editId, makeId = makeRecordId) {
  if (editId) return rows.map((r) => (String(r.id) === String(editId) ? Object.assign({}, r, draft) : r));
  return [Object.assign({ id: makeId() }, draft), ...rows];
}

export const findRow = (rows, id) => rows.find((x) => String(x.id) === String(id));
export const removeRow = (rows, id) => rows.filter((x) => String(x.id) !== String(id));

// ── الاستيراد من Excel (بوابة الاتصال فقط) ──
// sheetRows: صفوف الورقة الأولى كما تعيدها XLSX.utils.sheet_to_json(..., { header: 1, defval: '' })
// تُعيد { rows, added }: السجلات الجديدة تُضاف في نهاية القائمة (لا أولها)، وتُتجاهل المكررة (الاسم + الهاتف) حتى داخل الملف نفسه.
export function parseImport(gate, existing, sheetRows, now = Date.now()) {
  const h = (sheetRows[0] || []).map((x) => String(x));
  const hasH = h.some((x) => /[^\d\s]/.test(x) && /(اسم|مسار|هاتف|phone|name|massar|tel)/i.test(x));
  const ix = (re) => { const i = h.findIndex((x) => re.test(x)); return hasH ? i : -1; };
  let cn = ix(/اسم|name|nom/i);
  let cm = ix(/مسار|massar|code/i);
  let cp = ix(/هاتف|phone|tel|gsm|mobile|رقم/i);
  if (cn < 0) cn = 0;
  if (cm < 0) cm = 1;
  if (cp < 0) cp = 2;
  const firstResult = gate.fields.find((f) => f.k === 'result').opts[0];
  const rows = existing.slice();
  let n = 0;
  sheetRows.slice(hasH ? 1 : 0).forEach((r) => {
    const name = String(r[cn] || '').trim();
    let ph = String(r[cp] || '').replace(/\D/g, '');
    if (ph.length === 9) ph = '0' + ph;
    if (!name && !ph) return;
    if (rows.some((x) => x.name === name && x.phone === ph)) return;
    rows.push({ id: now + '' + n++, name, massar: String(r[cm] || '').trim(), phone: ph, time: '', result: firstResult, notes: '', date: '' });
  });
  return { rows, added: n };
}

// ── المعاينة والطباعة ──
// ctx: { logo, directorate, institution, today } تُحقن من الخارج (الشعار من window، والمديرية من الملف الشخصي، والتاريخ من الساعة)
export function reportHtml(title, fields, rows, ctx) {
  const th = 'padding:6px 8px;text-align:center;border:1px solid #000;background:#fff;color:#000;font-weight:800;-webkit-print-color-adjust:exact;print-color-adjust:exact;';
  const td = 'padding:5px 8px;border:1px solid #cbd5e1;vertical-align:top;overflow-wrap:anywhere;';
  // سجل السلوكات يُطبع ويُصدَّر أفقياً (A4)، وأعمدة التاريخ والقسم ورقم مسار لا تنكسر
  const wide = String(title).startsWith(BEHAVIOR_GATE.print);
  const landscape = wide ? '<style data-landscape="1">@media print{@page{size:A4 landscape;margin:0}@page i-report{size:A4 landscape;margin:0}}</style>' : '';
  const keep = (f) => (wide && ['date', 'cls', 'massar'].includes(f.k) ? 'white-space:nowrap;' : '');
  const body = rows.length
    ? rows.map((r, i) => '<tr><td style="' + td + 'text-align:center;">' + (i + 1) + '</td>' + fields.map((f) => '<td style="' + td + keep(f) + '">' + (iEsc(cellValue(f, r)) || '—') + '</td>').join('') + '</tr>').join('')
    : '<tr><td colspan="' + (fields.length + 1) + '" style="' + td + 'text-align:center;">' + NO_RECORDS_TEXT + '</td></tr>';
  const logo = ctx.logo || '';
  return landscape + '<div class="new-report-header"><div class="nrh-logo">' + (logo ? '<img id="ministry-logo-img" src="' + logo + '" alt="شعار الوزارة" style="width:100%;height:auto;max-height:160px;object-fit:contain;display:block;background:white;">' : '') + '</div>' +
    '<div class="nrh-dir">' + iEsc(ctx.directorate) + '</div><div class="nrh-school">' + iEsc(ctx.institution || 'المؤسسة التعليمية') + '</div><div class="nrh-title">' + iEsc(title) + '</div></div>' +
    '<div class="report-section-title">عدد السجلات: ' + rows.length + ' — بتاريخ ' + ctx.today + '</div>' +
    '<table class="proc-table-report" style="width:100%;border-collapse:collapse;font-size:0.8rem;font-family:\'Cairo\',sans-serif;"><thead><tr><th style="' + th + 'width:4%;">#</th>' + fields.map((f) => '<th style="' + th + '">' + f.l + '</th>').join('') + '</tr></thead><tbody>' + body + '</tbody></table>' +
    '<div class="signatures"><div class="sig-block"><div class="sig-line"></div>المختص الاجتماعي</div><div class="sig-block"><div class="sig-line"></div>مدير المؤسسة</div></div>';
}

// عنوان نافذة المعاينة، واسم الملف الافتراضي عند التصدير إلى Word (الفراغات ← _)
export function printTitle(title) {
  return { text: '📄 ' + title, file: title.replace(/\s+/g, '_') };
}

// اسم المديرية: school في الملف الشخصي وإلا الافتراضي (كما في getDirectorate القديمة)
export const directorateOf = (profile) => (profile && profile.school) ? profile.school : 'مديرية الحي الحسني';

// ── شارة المتابعة على بلاطة البوابة ──
export const followCount = (rows) => (rows || []).filter((r) => r.status !== DONE_STATUS).length;
