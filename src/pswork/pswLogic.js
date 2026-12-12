// منطق بوابة «ورشات المهارات النفسية والاجتماعية» — دوال بحتة بلا DOM (على طريقة صفحة مسار: 4 ورشات لكل قسم بتواريخ وأوقات + لائحة التلاميذ).
// المجموعة المخزَّنة: pswPrograms (تُحفظ لكل موسم دراسي). عنصرها:
//   { id, cycle, level, cls, theme, notes, sessions: [ { date:'YYYY-MM-DD', from:'HH:MM', to:'HH:MM', title, done, absent:[اسم تلميذ] } × 4 ] }
export const PSW_KEY = 'pswPrograms';
export const SESSIONS_COUNT = 4;
export const CYCLES = ['الابتدائي', 'الثانوي الإعدادي', 'الثانوي التأهيلي'];

export const MSG = {
  CLASS_FIRST: '⚠️ اختر القسم أولاً.',
  DUP: '⚠️ هذا القسم مبرمج من قبل — عدّل برمجته من الجدول.',
  SAVED: '✅ تم حفظ برمجة الورشات.',
  DELETE: 'حذف برمجة هذا القسم نهائياً؟',
  EMPTY: '📂 لا توجد برمجة بعد. اضغط «إضافة» لبرمجة ورشات قسم.',
  NO_RESULTS: '🔍 لا توجد نتائج تطابق البحث.',
  NO_STUDENTS: 'لا يوجد تلاميذ لهذا القسم في لائحة التلاميذ.',
  EXPORT_FAIL: 'تعذّر إنشاء ملف Excel.',
};

const v = (x) => String(x == null ? '' : x).trim();
export const blankSession = () => ({ date: '', from: '', to: '', title: '', done: false, absent: [] });
export const blankProgram = (now = Date.now()) => ({
  id: 'psw_' + now, cycle: '', level: '', cls: '', theme: '', notes: '',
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
  return { ...base, id: v(src.id) || base.id, cycle: v(src.cycle), level: v(src.level), cls: v(src.cls), theme: v(src.theme), notes: v(src.notes), sessions };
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
export const isDuplicate = (list, p) => list.some((x) => x.id !== p.id && v(x.cls) === v(p.cls));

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
  return list.filter((p) => (!cycle || p.cycle === cycle) && (!t || [p.cls, p.level, p.theme].some((x) => v(x).toLowerCase().includes(t))));
}

// الترتيب: حسب القسم (عربياً مع الأرقام)
export const sortList = (list) => list.slice().sort((a, b) => a.cls.localeCompare(b.cls, 'ar', { numeric: true }));

// صفوف التصدير (Excel): صف لكل قسم بأعمدة الورشات الأربع
export function exportRows(list) {
  return sortList(list).map((p) => {
    const row = { 'السلك': p.cycle, 'المستوى': p.level, 'القسم': p.cls, 'المحور': p.theme };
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
