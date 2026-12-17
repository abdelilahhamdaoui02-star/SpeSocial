// منطق بوابة «ورشات المهارات النفسية والاجتماعية» — دوال بحتة بلا DOM (على طريقة صفحة مسار: 4 ورشات لكل قسم بتواريخ وأوقات + لائحة التلاميذ).
// المجموعة المخزَّنة: pswPrograms (تُحفظ لكل موسم دراسي). عنصرها:
//   { id, cycle, level, cls, theme, notes, sessions: [ { date:'YYYY-MM-DD', from:'HH:MM', to:'HH:MM', title, done, absent:[اسم تلميذ] } × 4 ] }
export const PSW_KEY = 'pswPrograms';
export const SESSIONS_COUNT = 4;
export const GROUPS = ['المجموعة 1', 'المجموعة 2']; // يمكن تقسيم القسم الواحد إلى مجموعتين (لكل مجموعة برمجتها وتلاميذها وغيابها)
export const MAX_MEMBERS = 20; // الحد الأقصى للتلاميذ المشاركين في مجموعة الورشات
export const CYCLES = ['الابتدائي', 'الثانوي الإعدادي', 'الثانوي التأهيلي'];

export const MSG = {
  CLASS_FIRST: '⚠️ اختر القسم أولاً.',
  DUP: '⚠️ هذا القسم (أو هذه المجموعة) مبرمج من قبل — عدّل برمجته من الجدول.',
  GROUP_MEMBERS: '⚠️ حدّد تلاميذ هذه المجموعة أولاً (حتى لا يُحتسب كل القسم).',
  SAVED: '✅ تم حفظ برمجة الورشات.',
  DELETE: 'حذف برمجة هذا القسم نهائياً؟',
  EMPTY: '📂 لا توجد برمجة بعد. اضغط «إضافة» لبرمجة ورشات قسم.',
  NO_RESULTS: '🔍 لا توجد نتائج تطابق البحث.',
  MAX_REACHED: '⚠️ بلغتَ الحد الأقصى: 20 تلميذاً في المجموعة.',
  NO_STUDENTS: 'لا يوجد تلاميذ لهذا القسم في لائحة التلاميذ.',
  EXPORT_FAIL: 'تعذّر إنشاء ملف Excel.',
};

const v = (x) => String(x == null ? '' : x).trim();
export const blankSession = () => ({ date: '', from: '', to: '', title: '', done: false, absent: [] });
export const blankProgram = (now = Date.now()) => ({
  id: 'psw_' + now, cycle: '', level: '', cls: '', group: '', theme: '', notes: '', members: [],
  sessions: Array.from({ length: SESSIONS_COUNT }, blankSession),
});
export const clone = (o) => JSON.parse(JSON.stringify(o));

// يضمن 4 جلسات بالحقول كاملة (سجل قديم أو تالف)
export function normalize(p) {
  const base = blankProgram(0);
  const src = p && typeof p === 'object' ? p : {};
  const sessions = Array.from({ length: SESSIONS_COUNT }, (_, i) => {
    const s = (src.sessions && src.sessions[i]) || {};
    return { date: v(s.date), from: v(s.from), to: v(s.to), title: v(s.title), done: !!s.done, absent: Array.isArray(s.absent) ? s.absent.map(String) : [] };
  });
  const members = Array.isArray(src.members) ? [...new Set(src.members.map(v).filter(Boolean))].slice(0, MAX_MEMBERS) : [];
  return { ...base, id: v(src.id) || base.id, cycle: v(src.cycle), level: v(src.level), cls: v(src.cls), group: GROUPS.includes(v(src.group)) ? v(src.group) : '', theme: v(src.theme), notes: v(src.notes), members, sessions };
}

export const normalizeAll = (list) => (Array.isArray(list) ? list.map(normalize) : []);

// الاستنتاج التلقائي للسلك من اسم القسم/المستوى (اختياري للمستخدم: يمكنه تغييره)
export function guessCycle(cls) {
  const s = v(cls);
  if (/(ابتدائي|primaire)/i.test(s)) return 'الابتدائي';
  if (/(تأهيلي|جذع|باك|bac|1ère|2ème|tronc)/i.test(s)) return 'الثانوي التأهيلي';
  return '';
}

export function canSave(p) { return !!v(p && p.cls); }
// لا يُسمح بقسمين بنفس الاسم في الموسم نفسه
// قسم واحد قد تكون له برمجة كاملة (بلا مجموعة) أو مجموعتان؛ لا تتكرر نفس (القسم + المجموعة)
export const isDuplicate = (list, p) => list.some((x) => x.id !== p.id && v(x.cls) === v(p.cls) && v(x.group) === v(p.group));
// اسم العرض: «1APIC-6 — المجموعة 1»
export const labelOf = (p) => v(p && p.cls) + (v(p && p.group) ? ' — ' + v(p.group) : '');
// تلاميذ القسم المحجوزون لمجموعة أخرى من القسم نفسه (فلا يُحدَّد تلميذ في مجموعتين)
export function takenByOthers(list, p) {
  const taken = new Map();
  list.filter((x) => x.id !== p.id && v(x.cls) === v(p.cls) && v(x.group) !== v(p.group)).forEach((x) => (x.members || []).forEach((n) => taken.set(n, x.group || 'برمجة القسم')));
  return taken;
}

export function upsert(list, p) {
  const n = normalize(p);
  const i = list.findIndex((x) => x.id === n.id);
  if (i === -1) return [n, ...list];
  const next = list.slice(); next[i] = n; return next;
}

// التاريخ بصيغة dd-mm-yyyy كما في مسار/المغرب
export function fmtDate(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v(iso));
  return m ? `${m[3]}-${m[2]}-${m[1]}` : '';
}
export const fmtTime = (s) => (s && (s.from || s.to) ? `(${s.from || '…'} - ${s.to || '…'})` : '');

// لائحة تلاميذ قسم ما من لائحة التلاميذ، مرتبة بالاسم
export function studentsOfClass(students, cls) {
  const c = v(cls);
  return (students || [])
    .filter((s) => v(s && s.class) === c)
    .map((s) => ({ name: v(s.fullName || s.name), massar: v(s.massar), gender: v(s.gender) }))
    .filter((s) => s.name)
    .sort((a, b) => a.name.localeCompare(b.name, 'ar'));
}

// التلاميذ المشاركون في مجموعة الورشات (يحدّدهم المستخدم يدوياً من لائحة القسم، بحد أقصى 20).
// برمجة قديمة بلا تحديد (members فارغة) ← يُعتبر كل تلاميذ القسم مشاركين، فلا يتغير شيء في بياناتها.
export function rosterOf(program, students) {
  const all = studentsOfClass(students, program && program.cls);
  const m = program && Array.isArray(program.members) ? program.members : [];
  return m.length ? all.filter((s) => m.includes(s.name)) : all;
}

// تبديل مشارك: إضافة (ما لم يبلغ الحد الأقصى) أو إزالة. تُعيد { members, blocked }
export function toggleMember(members, name) {
  const cur = Array.isArray(members) ? members : [];
  if (cur.includes(name)) return { members: cur.filter((x) => x !== name), blocked: false };
  if (cur.length >= MAX_MEMBERS) return { members: cur, blocked: true };
  return { members: [...cur, name], blocked: false };
}

// حضور جلسة: عدد الحاضرين = تلاميذ القسم − الغائبين المسجَّلين
export function attendanceOf(session, students) {
  const total = students.length;
  const absent = students.filter((s) => (session.absent || []).includes(s.name)).length;
  return { total, absent, present: total - absent };
}

export const toggleAbsent = (session, name) => {
  const has = (session.absent || []).includes(name);
  return { ...session, absent: has ? session.absent.filter((x) => x !== name) : [...(session.absent || []), name] };
};

// ملخص أعلى الصفحة
export function summary(list) {
  let sessions = 0; let done = 0;
  list.forEach((p) => p.sessions.forEach((s) => { if (s.date) sessions += 1; if (s.done) done += 1; }));
  return { classes: list.length, sessions, done };
}

// ترشيح الجدول: السلك + نص (القسم/المستوى/المحور)
export function filterList(list, { cycle = '', text = '' } = {}) {
  const t = v(text).toLowerCase();
  return list.filter((p) => (!cycle || p.cycle === cycle) && (!t || [p.cls, p.group, p.level, p.theme].some((x) => v(x).toLowerCase().includes(t))));
}

// الترتيب: حسب القسم (عربياً مع الأرقام)
export const sortList = (list) => list.slice().sort((a, b) => a.cls.localeCompare(b.cls, 'ar', { numeric: true }) || v(a.group).localeCompare(v(b.group), 'ar', { numeric: true }));

// صفوف التصدير (Excel): صف لكل قسم بأعمدة الورشات الأربع
export function exportRows(list) {
  return sortList(list).map((p) => {
    const row = { 'السلك': p.cycle, 'المستوى': p.level, 'القسم': p.cls, 'المجموعة': p.group, 'المحور': p.theme };
    p.sessions.forEach((s, i) => {
      row[`الورشة ${i + 1}`] = s.date ? `${fmtDate(s.date)} ${fmtTime(s)}`.trim() : '';
      row[`إنجاز ${i + 1}`] = s.done ? 'منجزة' : (s.date ? 'مبرمجة' : '');
    });
    row['ملاحظات'] = p.notes;
    return row;
  });
}

// صفوف تصدير لائحة تلاميذ قسم مع حضور كل ورشة
export function studentRows(p, students) {
  return students.map((s, i) => {
    const row = { '#': i + 1, 'الاسم الكامل': s.name, 'رقم مسار': s.massar };
    p.sessions.forEach((x, k) => { row[`الورشة ${k + 1}`] = !x.date && !x.done ? '' : ((x.absent || []).includes(s.name) ? 'غائب(ة)' : 'حاضر(ة)'); });
    return row;
  });
}

// ══════════════ الطباعة (HTML مستقل بلا DOM) ══════════════
export const iEsc = (t) => String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// خط الطباعة: Amiri — العناوين 16pt والمتن 14pt. كتل /*P*/…/*/P*/ خاصة بالطباعة/PDF فقط (تُحذف عند تصدير Word لأن Word له هوامش صفحته الحقيقية).
const FONT_LINK = '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&display=swap">';
const PRINT_CSS = `
/*P*/@page{size:A4 portrait;margin:0}  /* هامش 0 يُخفي ترويسة/تذييل المتصفح (التاريخ، العنوان، الرابط، رقم الصفحة)؛ الهامش العلوي والسفلي لكل صفحة عبر صفّي thead/tfoot الفارغين في .pgw */
html,body{margin:0;padding:0}
body{padding:0 14mm}
.pgw{width:100%;border-collapse:collapse}
.pgw>thead>tr>td,.pgw>tfoot>tr>td{border:0;padding:0;height:12mm}
.pgw>tbody>tr>td.pgc{border:0;padding:0;text-align:right;vertical-align:top}
tr{break-inside:avoid;page-break-inside:avoid}
h1,h3,h4,.hd{break-after:avoid;page-break-after:avoid}
*{-webkit-print-color-adjust:exact;print-color-adjust:exact}/*/P*/
*{box-sizing:border-box}
body{font-family:'Amiri','Cairo','Traditional Arabic','Segoe UI',Tahoma,Arial,serif;direction:rtl;color:#111;font-size:14pt;line-height:1.55}
.hd{text-align:center;border-bottom:2px solid #1e3a8a;padding-bottom:8px;margin-bottom:10px}
.hd .lg{margin:0 0 4px;text-align:center}.hd img{max-height:78px;max-width:150px}.hd .tx{margin:0;font-size:16pt;line-height:1.6;font-weight:700}
h1{text-align:center;font-size:16pt;margin:8px 0;color:#1e3a8a}
h3,h4{font-size:16pt}
.meta{margin-bottom:10px;font-size:14pt}.meta span{display:inline-block;margin-left:22px}.meta b{color:#1e3a8a}
table{width:100%;border-collapse:collapse}
th,td{border:1px solid #444;padding:4px 6px;text-align:center;font-size:14pt}
th{background:#e0e7ff;font-size:14pt;font-weight:700}td.l{text-align:right}
.abs{background:#fee2e2;font-weight:700}
.sum{margin-top:10px;font-size:14pt}
table.sg{margin-top:36px;font-size:14pt}table.sg td{border:0;width:50%;font-size:14pt;font-weight:700}
`;

export function headerHtml(h) {
  const hh = h || {};
  const lines = [hh.ministry, hh.directorate, hh.institution].filter(Boolean).map(iEsc).join('<br>');
  return `<div class="hd">${hh.logo ? `<p class="lg"><img src="${iEsc(hh.logo)}" alt=""></p>` : ''}<p class="tx">${lines}</p></div>`;
}
// يُلَفّ المحتوى بجدول خارجي (.pgw) لإعطاء هامش علوي/سفلي ثابت لكل صفحة مطبوعة؛ العلامتان psw:body تحدّدان المحتوى الحقيقي لتصدير Word.
export const docHtml = (title, body) => `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><title>${iEsc(title)}</title>${FONT_LINK}<style>${PRINT_CSS}</style></head><body><table class="pgw"><thead><tr><td></td></tr></thead><tfoot><tr><td></td></tr></tfoot><tbody><tr><td class="pgc"><!--psw:body-->${body}<!--/psw:body--></td></tr></tbody></table></body></html>`;

// ورقة الغياب لورشة واحدة. blank=true → ورقة فارغة للتعبئة اليدوية (دون إظهار الغياب المسجَّل)
export function attendanceSheetHtml({ program, index, students, header, blank = false }) {
  const s = program.sessions[index] || {};
  const att = attendanceOf(s, students);
  const rows = students.map((st, i) => {
    const isAbs = !blank && (s.absent || []).includes(st.name);
    return `<tr${isAbs ? ' class="abs"' : ''}><td>${i + 1}</td><td class="l">${iEsc(st.name)}</td><td>${iEsc(st.massar)}</td>`
      + `<td>${blank ? '' : (isAbs ? '' : '✔')}</td><td>${blank ? '' : (isAbs ? '✔' : '')}</td><td></td></tr>`;
  }).join('');
  const body = headerHtml(header)
    + `<h1>ورقة الغياب — الورشة ${index + 1}</h1><div style="text-align:center;margin-bottom:6px">ورشات المهارات النفسية والاجتماعية</div>`
    + `<div class="meta"><span><b>القسم:</b> ${iEsc(program.cls)}</span>${program.group ? `<span><b>المجموعة:</b> ${iEsc(program.group)}</span>` : ''}${program.cycle ? `<span><b>السلك:</b> ${iEsc(program.cycle)}</span>` : ''}`
    + `<span><b>التاريخ:</b> ${iEsc(fmtDate(s.date)) || '..../..../........'}</span><span><b>التوقيت:</b> ${iEsc(fmtTime(s).replace(/[()]/g, '')) || '..........'}</span>`
    + `${s.title ? `<span><b>العنوان:</b> ${iEsc(s.title)}</span>` : ''}</div>`
    + `<table><thead><tr><th>#</th><th>الاسم الكامل</th><th>رقم مسار</th><th>حاضر(ة)</th><th>غائب(ة)</th><th>ملاحظات</th></tr></thead><tbody>${rows || '<tr><td colspan="6">لا يوجد تلاميذ</td></tr>'}</tbody></table>`
    + (blank ? '' : `<div class="sum"><b>عدد التلاميذ:</b> ${att.total} &nbsp; <b>الحاضرون:</b> ${att.present} &nbsp; <b>الغائبون:</b> ${att.absent}</div>`)
    + `<table class="sg"><tr><td>توقيع المختص الاجتماعي</td><td>توقيع الإدارة</td></tr></table>`;
  return docHtml('ورقة الغياب', body);
}

// برمجة الورشات: جدول الأقسام بأعمدة الورشات الأربع
export function scheduleHtml({ list, header }) {
  const rows = sortList(list).map((p) => `<tr><td class="l"><b>${iEsc(p.cls)}</b>${p.group ? `<br>${iEsc(p.group)}` : ''}${p.level ? `<br>${iEsc(p.level)}` : ''}</td><td>${iEsc(p.cycle)}</td>`
    + p.sessions.map((s) => `<td>${s.date ? `${iEsc(fmtDate(s.date))}<br>${iEsc(fmtTime(s))}${s.title ? `<br>${iEsc(s.title)}` : ''}${s.done ? '<br>✔ منجزة' : ''}` : '—'}</td>`).join('') + '</tr>').join('');
  const body = headerHtml(header)
    + '<h1>برمجة ورشات المهارات النفسية والاجتماعية</h1>'
    + `<table><thead><tr><th>القسم</th><th>السلك</th>${[1, 2, 3, 4].map((n) => `<th>الورشة ${n}</th>`).join('')}</tr></thead><tbody>${rows || '<tr><td colspan="6">لا توجد برمجة</td></tr>'}</tbody></table>`
    + '<table class="sg"><tr><td>توقيع المختص الاجتماعي</td><td>توقيع الإدارة</td></tr></table>';
  return docHtml('برمجة الورشات', body).replace('@page{size:A4 portrait', '@page{size:A4 landscape');
}
