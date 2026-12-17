// المنظِّم التلقائي لمجموعات «ورشات المهارات النفسية والاجتماعية» — دوال بحتة بلا DOM.
// المعايير (قابلة للتعديل من LIMITS):
//   1) كل قسم يُقسَّم إلى مجموعتين؛ ولا يتجاوز مجموع المجموعات في الأولى والثانية إعدادي 8 مجموعات
//   2) تصدير البرمجة الزمنية الخاصة بالتلاميذ (Excel / جدول مطبوع / استدعاءات فردية)
//   3) أيام الورشات يحدّدها المستخدم، بورشة واحدة في اليوم وبحد أقصى 3 ورشات في الأسبوع
//   4) مدة الورشة الواحدة لا تتجاوز ساعتين
import {
  MAX_MEMBERS, SESSIONS_COUNT, GROUPS, blankProgram, normalize, studentsOfClass, rosterOf, sortList, fmtDate, fmtTime, iEsc, docHtml, headerHtml,
} from './pswLogic.js';

export const LIMITS = Object.freeze({ MAX_GROUPS_LOWER: 8, MAX_PER_WEEK: 3, MAX_MINUTES: 120 });
export const WEEKDAYS = [[1, 'الاثنين'], [2, 'الثلاثاء'], [3, 'الأربعاء'], [4, 'الخميس'], [5, 'الجمعة'], [6, 'السبت']];
export const DURATIONS = [30, 45, 60, 75, 90, 105, 120];
export const LEVEL_LABELS = { 1: 'الأولى إعدادي', 2: 'الثانية إعدادي', 3: 'الثالثة إعدادي' };
const DAY_NAMES = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

export const PMSG = {
  NO_CLASS: 'اختر قسماً واحداً على الأقل.',
  NO_DAY: 'اختر يوماً واحداً على الأقل للورشات.',
  TOO_MANY_DAYS: `لا يمكن برمجة أكثر من ${LIMITS.MAX_PER_WEEK} ورشات في الأسبوع (ورشة واحدة في كل يوم مختار).`,
  BAD_DURATION: `مدة الورشة يجب أن تكون بين 1 و${LIMITS.MAX_MINUTES} دقيقة (ساعتان كحد أقصى).`,
  BAD_FROM: 'أدخل ساعة بداية صحيحة.',
  OVER_MIDNIGHT: 'وقت نهاية الورشة يتجاوز منتصف الليل.',
  BAD_START: 'أدخل تاريخ بداية صحيحاً.',
  NO_SLOTS: 'تعذّر إيجاد حصص كافية — غيّر تاريخ البداية أو أضف أياماً.',
  NO_STUDENTS_ALL: 'لا يوجد تلاميذ في الأقسام المختارة (استورد لائحة التلاميذ أولاً).',
};

const v = (x) => String(x == null ? '' : x).trim();
const byName = (a, b) => a.name.localeCompare(b.name, 'ar');

// ── المستوى ──
export function levelOfClass(cls) {
  const s = v(cls);
  if (!s || /(باك|bac|جذع|tronc|تأهيلي|ابتدائي|primaire)/i.test(s) || /^\s*\d\s*ap(?![a-z])/i.test(s)) return 0;
  if (/(الأولى|الاولى)/.test(s)) return 1;
  if (/(الثانية|الثانيه)/.test(s)) return 2;
  if (/(الثالثة|الثالثه)/.test(s)) return 3;
  const m = /^\s*([123])(?!\d)/.exec(s);
  return m ? +m[1] : 0;
}
// الأولى والثانية إعدادي هما المحكومتان بسقف 8 مجموعات
export const isCapped = (cls) => { const l = levelOfClass(cls); return l === 1 || l === 2; };

// ── تقسيم القسم إلى مجموعتين متوازنتين (الحجم والجنس) ──
const genderOf = (g) => {
  const s = v(g).toLowerCase();
  if (/(أنثى|انثى|إناث|اناث|female|^f|بنت)/.test(s)) return 'f';
  if (/(ذكر|male|^m|ولد)/.test(s)) return 'm';
  return 'u';
};
export function splitClass(roster) {
  const buckets = { m: [], f: [], u: [] };
  (roster || []).forEach((s) => buckets[genderOf(s.gender)].push(s));
  const a = []; const b = [];
  ['m', 'f', 'u'].forEach((k) => buckets[k].sort(byName).forEach((s) => (a.length <= b.length ? a : b).push(s)));
  return [a.sort(byName), b.sort(byName)];
}
const groupsInClass = (n) => (n >= 2 ? 2 : (n === 1 ? 1 : 0));

// ── التواريخ ──
const parse = (iso) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v(iso));
  if (!m) return null;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCMonth() === +m[2] - 1 ? d : null;
};
const toIso = (d) => d.toISOString().slice(0, 10);
export const dayName = (iso) => { const d = parse(iso); return d ? DAY_NAMES[d.getUTCDay()] : ''; };
export const weekKey = (iso) => { const d = parse(iso); const dow = (d.getUTCDay() + 6) % 7; return toIso(new Date(d.getTime() - dow * 86400000)); };
export const parseDates = (text) => [...new Set(String(text || '').match(/\d{4}-\d{2}-\d{2}/g) || [])].filter((x) => parse(x));
const toMin = (t) => { const m = /^(\d{1,2}):(\d{2})$/.exec(v(t)); return m && +m[1] < 24 && +m[2] < 60 ? +m[1] * 60 + +m[2] : null; };
const fromMin = (n) => String(Math.floor(n / 60)).padStart(2, '0') + ':' + String(n % 60).padStart(2, '0');
export const minutesOf = (s) => { const a = toMin(s && s.from); const b = toMin(s && s.to); return a != null && b != null && b > a ? b - a : 0; };

// الحصص المتاحة: أيام مختارة فقط، بدون تواريخ مشغولة، وبحد أقصى perWeek ورشات في الأسبوع
export function generateSlots({ start, days, count, busy = new Set(), weekLoad = new Map(), perWeek = LIMITS.MAX_PER_WEEK }) {
  const out = []; const load = new Map(weekLoad);
  let d = parse(start);
  if (!d || !days.length) return out;
  for (let i = 0; i < 900 && out.length < count; i += 1, d = new Date(d.getTime() + 86400000)) {
    const iso = toIso(d);
    if (!days.includes(d.getUTCDay()) || busy.has(iso)) continue;
    const wk = weekKey(iso);
    if ((load.get(wk) || 0) >= perWeek) continue;
    load.set(wk, (load.get(wk) || 0) + 1); out.push(iso);
  }
  return out;
}

const keyOf = (p) => v(p.cls) + '|' + v(p.group);
// عدد المجموعات المحكومة بالسقف إن اختيرت هذه الأقسام (مع المجموعات الباقية من أقسام أخرى)
export function countCappedGroups(selected, students, existing = []) {
  const sel = new Set(selected.map(v));
  const kept = new Set(existing.filter((x) => !sel.has(v(x.cls)) && isCapped(x.cls)).map(keyOf));
  let n = kept.size;
  sel.forEach((c) => { if (isCapped(c)) n += groupsInClass(studentsOfClass(students, c).length); });
  return n;
}

// ── التخطيط ──
// params: { classes, days:[1..6], start, from:'HH:MM', minutes, order:'group'|'round', excluded:[iso] }
export function planPrograms(params, students, existing = [], now = Date.now()) {
  const p = { classes: [], days: [], start: '', from: '', minutes: LIMITS.MAX_MINUTES, order: 'group', excluded: [], ...params };
  const errors = []; const warnings = [];
  const classes = [...new Set(p.classes.map(v).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ar', { numeric: true }));
  const days = [...new Set(p.days.map(Number))].filter((d) => WEEKDAYS.some((w) => w[0] === d)).sort();
  if (!classes.length) errors.push(PMSG.NO_CLASS);
  if (!days.length) errors.push(PMSG.NO_DAY);
  if (days.length > LIMITS.MAX_PER_WEEK) errors.push(PMSG.TOO_MANY_DAYS);
  const minutes = Number(p.minutes);
  if (!(minutes > 0) || minutes > LIMITS.MAX_MINUTES) errors.push(PMSG.BAD_DURATION);
  const f = toMin(p.from);
  if (f == null) errors.push(PMSG.BAD_FROM);
  else if (minutes > 0 && f + minutes > 1440) errors.push(PMSG.OVER_MIDNIGHT);
  if (!parse(p.start)) errors.push(PMSG.BAD_START);

  // المجموعات
  const groups = [];
  classes.forEach((cls) => {
    const roster = studentsOfClass(students, cls);
    if (!roster.length) { warnings.push(`القسم ${cls}: لا تلاميذ في اللائحة فتم تجاوزه.`); return; }
    const parts = splitClass(roster);
    parts.forEach((part, i) => {
      if (!part.length) return;
      if (part.length > MAX_MEMBERS) warnings.push(`${cls} — ${GROUPS[i]}: ${part.length} تلميذاً؛ سيُحتفظ بأول ${MAX_MEMBERS} فقط.`);
      groups.push({ cls, group: GROUPS[i], members: part.slice(0, MAX_MEMBERS).map((s) => s.name) });
    });
  });
  if (classes.length && !groups.length) errors.push(PMSG.NO_STUDENTS_ALL);

  const planned = new Set(groups.map((g) => g.cls));
  const cappedNew = groups.filter((g) => isCapped(g.cls)).length;
  const cappedKept = new Set(existing.filter((x) => !planned.has(v(x.cls)) && isCapped(x.cls)).map(keyOf)).size;
  const cappedTotal = cappedNew + cappedKept;
  if (cappedTotal > LIMITS.MAX_GROUPS_LOWER) errors.push(`عدد المجموعات في الأولى والثانية إعدادي هو ${cappedTotal} ويتجاوز الحد الأقصى (${LIMITS.MAX_GROUPS_LOWER}). قلّل عدد الأقسام المختارة.`);

  const replaced = existing.filter((x) => planned.has(v(x.cls))).map((x) => x.id);
  const base = { ok: false, errors, warnings, programs: [], replaced, cappedTotal, perWeek: days.length };
  if (errors.length) return base;

  // الحصص المحجوزة من برمجة أقسام أخرى تبقى كما هي
  const kept = existing.filter((x) => !replaced.includes(x.id)).map(normalize);
  const busy = new Set(p.excluded); const weekLoad = new Map();
  kept.forEach((x) => x.sessions.forEach((s) => { if (s.date && parse(s.date)) { busy.add(s.date); const k = weekKey(s.date); weekLoad.set(k, (weekLoad.get(k) || 0) + 1); } }));
  const slots = generateSlots({ start: p.start, days, count: groups.length * SESSIONS_COUNT, busy, weekLoad });
  if (slots.length < groups.length * SESSIONS_COUNT) return { ...base, errors: [PMSG.NO_SLOTS] };

  const to = fromMin(f + minutes); const from = fromMin(f);
  const G = groups.length;
  const programs = groups.map((g, i) => {
    const prog = blankProgram(now + i);
    prog.id = `psw_${now}_${i}`;
    prog.cls = g.cls; prog.group = g.group; prog.members = g.members;
    prog.level = LEVEL_LABELS[levelOfClass(g.cls)] || '';
    prog.cycle = levelOfClass(g.cls) ? 'الثانوي الإعدادي' : '';
    prog.sessions = prog.sessions.map((s, k) => ({ ...s, date: slots[p.order === 'round' ? k * G + i : i * SESSIONS_COUNT + k], from, to }));
    return normalize(prog);
  });
  const weeks = new Set(slots.map(weekKey)).size;
  return { ...base, ok: true, programs, weeks, lastDate: slots.slice().sort().pop(), firstDate: slots.slice().sort()[0] };
}

export const mergePlan = (existing, plan) => [...plan.programs, ...existing.filter((x) => !plan.replaced.includes(x.id))];

// ── التصدير ──
const sessionText = (s) => (s.date ? `${dayName(s.date)} ${fmtDate(s.date)} ${fmtTime(s)}`.trim() : '');

export function studentTimetableRows(programs, students) {
  const rows = [];
  sortList(programs).forEach((p) => rosterOf(p, students).forEach((st, i) => {
    const row = { 'القسم': p.cls, 'المجموعة': p.group || 'القسم كاملاً', '#': i + 1, 'الاسم الكامل': st.name, 'رقم مسار': st.massar };
    p.sessions.forEach((s, k) => { row[`الورشة ${k + 1}`] = sessionText(s); });
    rows.push(row);
  }));
  return rows;
}

const EXTRA_CSS = '.pg{page-break-after:always;break-after:page}.pg:last-child{page-break-after:auto;break-after:auto}.cards{display:grid;grid-template-columns:1fr 1fr;gap:8px}.card{border:1.5px solid #1e3a8a;border-radius:8px;padding:6px 8px;break-inside:avoid;font-size:14pt}.card h4{margin:0 0 4px;color:#1e3a8a;font-size:16pt}.card table{font-size:14pt}.card th,.card td{padding:2px 3px;font-size:14pt}';
const wrap = (title, body) => docHtml(title, body).replace('</style>', EXTRA_CSS + '</style>');
const sessionRows = (p) => p.sessions.map((s, k) => `<tr><td>${k + 1}</td><td>${iEsc(dayName(s.date)) || '—'}</td><td>${iEsc(fmtDate(s.date)) || '—'}</td><td>${iEsc(s.from) || '—'}</td><td>${iEsc(s.to) || '—'}</td></tr>`).join('');
const SESS_HEAD = '<thead><tr><th>الورشة</th><th>اليوم</th><th>التاريخ</th><th>من</th><th>إلى</th></tr></thead>';

// جدول مطبوع لكل مجموعة: برمجتها الزمنية + لائحة تلاميذها
export function timetableHtml({ programs, students, header }) {
  const pages = sortList(programs).map((p) => {
    const roster = rosterOf(p, students);
    return `<div class="pg">${headerHtml(header)}<h1>البرمجة الزمنية لورشات المهارات النفسية والاجتماعية</h1>`
      + `<div class="meta"><span><b>القسم:</b> ${iEsc(p.cls)}</span>${p.group ? `<span><b>المجموعة:</b> ${iEsc(p.group)}</span>` : ''}<span><b>عدد التلاميذ:</b> ${roster.length}</span></div>`
      + `<table>${SESS_HEAD}<tbody>${sessionRows(p)}</tbody></table>`
      + `<h3 style="margin:12px 0 6px">لائحة التلاميذ</h3>`
      + `<table><thead><tr><th>#</th><th>الاسم الكامل</th><th>رقم مسار</th></tr></thead><tbody>${roster.map((s, i) => `<tr><td>${i + 1}</td><td class="l">${iEsc(s.name)}</td><td>${iEsc(s.massar)}</td></tr>`).join('')}</tbody></table></div>`;
  }).join('');
  return wrap('البرمجة الزمنية للتلاميذ', pages || (headerHtml(header) + '<p>لا توجد برمجة</p>'));
}

// استدعاءات فردية: بطاقة لكل تلميذ بمواعيد ورشاته
export function slipsHtml({ programs, students, header }) {
  const cards = [];
  sortList(programs).forEach((p) => rosterOf(p, students).forEach((st) => {
    cards.push(`<div class="card"><h4>${iEsc(st.name)}</h4><div>${iEsc(p.cls)}${p.group ? ' — ' + iEsc(p.group) : ''}${st.massar ? ' — ' + iEsc(st.massar) : ''}</div><table>${SESS_HEAD}<tbody>${sessionRows(p)}</tbody></table></div>`);
  }));
  return wrap('استدعاءات الورشات', headerHtml(header) + '<h1>مواعيد ورشات المهارات النفسية والاجتماعية</h1><div class="cards">' + (cards.join('') || '<p>لا توجد برمجة</p>') + '</div>');
}
