// المنظِّم التلقائي لمجموعات الورشات النفسية والاجتماعية: المعايير الأربعة + التصدير.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as P from '../src/pswork/pswPlanner.js';

const mk = (cls, n, tag = '') => Array.from({ length: n }, (_, i) => ({ class: cls, fullName: `${tag}تلميذ ${String(i + 1).padStart(2, '0')} ${cls}`, massar: 'M' + cls + i, gender: i % 2 ? 'أنثى' : 'ذكر' }));
const students = [...mk('1APIC-1', 30), ...mk('1APIC-2', 31), ...mk('2APIC-1', 28), ...mk('2APIC-2', 26), ...mk('2APIC-3', 24), ...mk('3APIC-1', 30)];
const base = { classes: ['1APIC-1', '2APIC-1'], days: [1, 3], start: '2026-12-21', from: '09:00', minutes: 120 };
const dow = (iso) => new Date(iso + 'T00:00:00Z').getUTCDay();

test('المستوى: الأولى والثانية إعدادي محكومتان بالسقف دون الثالثة والتأهيلي', () => {
  assert.equal(P.levelOfClass('1APIC-6'), 1); assert.equal(P.levelOfClass('2APIC-3'), 2); assert.equal(P.levelOfClass('3APIC-1'), 3);
  assert.equal(P.levelOfClass('الأولى إعدادي 4'), 1); assert.equal(P.levelOfClass('1ère bac'), 0); assert.equal(P.levelOfClass('1AP-2'), 0);
  assert.ok(P.isCapped('1APIC-1') && P.isCapped('2APIC-1') && !P.isCapped('3APIC-1'));
});

test('1) كل قسم يُقسَّم إلى مجموعتين متوازنتين بلا تكرار تلميذ', () => {
  const r = P.planPrograms(base, students, []);
  assert.ok(r.ok, r.errors.join('|'));
  assert.equal(r.programs.length, 4);
  const c = r.programs.filter((p) => p.cls === '1APIC-1');
  assert.deepEqual(c.map((p) => p.group), ['المجموعة 1', 'المجموعة 2']);
  assert.equal(c[0].members.length, 15); assert.equal(c[1].members.length, 15);
  assert.equal(new Set([...c[0].members, ...c[1].members]).size, 30);
  const m = (p) => p.members.filter((n) => students.find((s) => s.fullName === n).gender === 'ذكر').length;
  assert.ok(Math.abs(m(c[0]) - m(c[1])) <= 1);
  r.programs.forEach((p) => assert.ok(p.members.length <= 20));
});

test('1) سقف 8 مجموعات في الأولى والثانية إعدادي', () => {
  const ok = P.planPrograms({ ...base, classes: ['1APIC-1', '1APIC-2', '2APIC-1', '2APIC-2'] }, students, []);
  assert.ok(ok.ok); assert.equal(ok.cappedTotal, 8);
  const bad = P.planPrograms({ ...base, classes: ['1APIC-1', '1APIC-2', '2APIC-1', '2APIC-2', '2APIC-3'] }, students, []);
  assert.ok(!bad.ok); assert.match(bad.errors.join(), /8/);
  // البرمجة الباقية من أقسام أخرى تُحتسب
  const first = P.planPrograms({ ...base, classes: ['1APIC-1', '1APIC-2', '2APIC-1'] }, students, []);
  const more = P.planPrograms({ ...base, classes: ['2APIC-2', '2APIC-3'] }, students, first.programs);
  assert.ok(!more.ok);
  // الثالثة إعدادي خارج السقف
  assert.ok(P.planPrograms({ ...base, classes: ['1APIC-1', '1APIC-2', '2APIC-1', '2APIC-2', '3APIC-1'] }, students, []).ok);
});

test('3) أيام الورشات المختارة فقط وبحد أقصى 3 ورشات في الأسبوع', () => {
  const r = P.planPrograms({ ...base, days: [1, 3, 5] }, students, []);
  assert.ok(r.ok);
  const dates = r.programs.flatMap((p) => p.sessions.map((s) => s.date));
  dates.forEach((d) => assert.ok([1, 3, 5].includes(dow(d))));
  const perWeek = {}; dates.forEach((d) => { const k = P.weekKey(d); perWeek[k] = (perWeek[k] || 0) + 1; });
  Object.values(perWeek).forEach((n) => assert.ok(n <= 3));
  assert.equal(new Set(dates).size, dates.length); // ورشة واحدة في اليوم
  assert.ok(!P.planPrograms({ ...base, days: [1, 2, 3, 4] }, students, []).ok);
  assert.ok(!P.planPrograms({ ...base, days: [] }, students, []).ok);
});

test('3) العطل والبرمجة السابقة لأقسام أخرى تُتجنّب', () => {
  const r = P.planPrograms({ ...base, days: [1], excluded: ['2026-12-21', '2026-12-28'] }, students, []);
  const dates = r.programs.flatMap((p) => p.sessions.map((s) => s.date));
  assert.ok(!dates.includes('2026-12-21') && !dates.includes('2026-12-28'));
  const a = P.planPrograms({ ...base, classes: ['1APIC-1'] }, students, []);
  const b = P.planPrograms({ ...base, classes: ['2APIC-1'] }, students, a.programs);
  const used = new Set(a.programs.flatMap((p) => p.sessions.map((s) => s.date)));
  b.programs.forEach((p) => p.sessions.forEach((s) => assert.ok(!used.has(s.date))));
});

test('4) مدة الورشة لا تتجاوز ساعتين', () => {
  const r = P.planPrograms({ ...base, from: '08:30', minutes: 90 }, students, []);
  r.programs.forEach((p) => p.sessions.forEach((s) => { assert.equal(s.from, '08:30'); assert.equal(s.to, '10:00'); assert.equal(P.minutesOf(s), 90); }));
  assert.ok(!P.planPrograms({ ...base, minutes: 121 }, students, []).ok);
  assert.ok(!P.planPrograms({ ...base, minutes: 0 }, students, []).ok);
  assert.ok(!P.planPrograms({ ...base, from: '23:30', minutes: 120 }, students, []).ok);
});

test('الترتيب: متتالٍ لكل مجموعة أو دوري، وكل مجموعة بأربع ورشات متباعدة زمنياً', () => {
  const g = P.planPrograms({ ...base, order: 'group' }, students, []);
  const d0 = g.programs[0].sessions.map((s) => s.date);
  assert.deepEqual(d0, d0.slice().sort());
  const rd = P.planPrograms({ ...base, order: 'round' }, students, []);
  assert.equal(rd.programs[0].sessions[0].date < rd.programs[0].sessions[1].date, true);
  rd.programs.forEach((p) => assert.equal(p.sessions.length, 4));
});

test('الاستبدال: إعادة التوليد لنفس القسم تحلّ محل القديم ولا تكرّر', () => {
  const a = P.planPrograms(base, students, []);
  const b = P.planPrograms({ ...base, classes: ['1APIC-1'] }, students, a.programs);
  assert.equal(b.replaced.length, 2);
  const merged = P.mergePlan(a.programs, b);
  assert.equal(merged.length, 4);
  assert.equal(new Set(merged.map((p) => p.cls + p.group)).size, 4);
});

test('2) تصدير البرمجة الزمنية للتلاميذ (صفوف + جدول مطبوع + استدعاءات)', () => {
  const r = P.planPrograms(base, students, []);
  const rows = P.studentTimetableRows(r.programs, students);
  assert.equal(rows.length, 30 + 28);
  assert.ok(rows[0]['الورشة 1'] && rows[0]['الورشة 4']);
  assert.match(rows[0]['الورشة 1'], /\d{2}-\d{2}-\d{4}/);
  const html = P.timetableHtml({ programs: r.programs, students, header: {} });
  assert.match(html, /المجموعة 1/); assert.match(html, /09:00/);
  const slips = P.slipsHtml({ programs: r.programs, students, header: {} });
  assert.equal((slips.match(/class="card"/g) || []).length, 58);
});
