// اختبار منطق الموسم الدراسي: التواريخ، المفاتيح، التوافق مع البيانات القديمة، وفصل تحميل الأرشيف عن الموسم الجديد.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../src/season/seasonLogic.js';
import { createUserData } from '../src/session/userData.js';
import { abmKey, abmCloudKey } from '../src/absence/absenceLogic.js';

test('موسم التاريخ: يبدأ 1 شتنبر', () => {
  assert.equal(S.seasonOfDate(new Date(2026, 8, 1)), '2026-2027');
  assert.equal(S.seasonOfDate(new Date(2026, 7, 31)), '2025-2026');
  assert.equal(S.seasonOfDate(new Date(2026, 11, 11)), '2026-2027');
  assert.equal(S.seasonOfDate(new Date(2027, 6, 20)), '2026-2027');
  assert.equal(S.seasonOfDate(new Date(2027, 8, 1)), '2027-2028');
});

test('نطاق الموسم وتسميته', () => {
  assert.deepEqual(S.seasonRange('2026-2027'), { from: '2026-09-01', to: '2027-07-20' });
  assert.equal(S.seasonLabel('2026-2027'), '01-09-2026 → 20-07-2027');
  assert.equal(S.nextSeason('2026-2027'), '2027-2028');
  assert.ok(S.isSeasonId('2026-2027') && !S.isSeasonId('2026-2028') && !S.isSeasonId('x'));
});

test('الموسم القادم يظهر بعد نهاية يوليوز وفي غشت فقط', () => {
  assert.equal(S.upcomingSeason(new Date(2027, 6, 20)), null);
  assert.equal(S.upcomingSeason(new Date(2027, 6, 21)), '2027-2028');
  assert.equal(S.upcomingSeason(new Date(2027, 7, 15)), '2027-2028');
  assert.equal(S.upcomingSeason(new Date(2027, 8, 1)), null);
  assert.deepEqual(S.listSeasons(new Date(2026, 11, 11)), ['2026-2027']);
  assert.deepEqual(S.listSeasons(new Date(2027, 7, 15)), ['2027-2028', '2026-2027']);
  assert.deepEqual(S.listSeasons(new Date(2028, 0, 5)), ['2027-2028', '2026-2027']);
});

test('المفاتيح: موسم القاعدة = القديمة بلا أي ترحيل', () => {
  assert.equal(S.seasonKey('ali', 'taskLog', '2026-2027'), 'ali:taskLog');
  assert.equal(S.seasonKey('ali', 'taskLog'), 'ali:taskLog');
  assert.equal(S.seasonKey('ali', 'taskLog', '2027-2028'), 'ali:2027-2028:taskLog');
  assert.equal(abmKey('ali'), 'app:abMonthly:ali');
  assert.equal(abmCloudKey('ali', '2026-2027'), 'ali:abMonthly');
  assert.equal(abmKey('ali', '2027-2028'), 'app:abMonthly:ali:2027-2028');
  assert.equal(abmCloudKey('ali', '2027-2028'), 'ali:2027-2028:abMonthly');
});

function makeEnv() {
  const store = new Map();
  const appData = { taskLog: [], followUp: [] };
  let season = '2026-2027';
  const events = [];
  const d = {
    state: { getUser: () => 'ali', setProfile() {} },
    appData, collectionKeys: ['taskLog', 'followUp'],
    storage: { get: async (k) => store.get(k) ?? null, set: async (k, v) => { store.set(k, v); } },
    local: { get() { return null; }, set() {}, remove() {} }, StudentDb: { clear() {}, replaceFromCustom() {} },
    emit: (n) => events.push(n), toast() {}, warn() {}, error() {}, log() {}, isCloud: () => false,
    updateAllLevelSelects() {}, schedule() {}, getSeason: () => season,
  };
  return { ud: createUserData(d), store, appData, setSeason: (s) => { season = s; }, events };
}

test('تغيير الموسم يفرّغ البوابات ويحفظ الأرشيف ويعيده', async () => {
  const { ud, store, appData, setSeason } = makeEnv();
  appData.taskLog = [{ id: 1 }];
  await ud.saveUserKey('taskLog');
  assert.ok(store.has('ali:taskLog'));

  setSeason('2027-2028');
  await ud.switchSeason();
  assert.deepEqual(appData.taskLog, []);          // الموسم الجديد فارغ
  appData.taskLog = [{ id: 2 }];
  await ud.saveUserKey('taskLog');
  assert.ok(store.has('ali:2027-2028:taskLog'));
  assert.deepEqual(JSON.parse(store.get('ali:taskLog')), [{ id: 1 }]); // أرشيف الموسم القديم لم يُمسّ

  setSeason('2026-2027');
  await ud.switchSeason();
  assert.deepEqual(appData.taskLog, [{ id: 1 }]);  // العودة للأرشيف
});

// ── ورشات المهارات النفسية والاجتماعية ──
import * as P from '../src/pswork/pswLogic.js';

test('ورشات المهارات: برمجة 4 ورشات وتطبيع السجلات', () => {
  const p = P.blankProgram(1);
  assert.equal(p.sessions.length, 4);
  assert.equal(P.normalize({ cls: ' 1APIC-1 ', sessions: [{ date: '2027-03-15', from: '14:00' }] }).sessions.length, 4);
  assert.equal(P.fmtDate('2027-03-15'), '15-03-2027');
  assert.equal(P.fmtTime({ from: '14:00', to: '16:00' }), '(14:00 - 16:00)');
});

test('ورشات المهارات: حفظ/منع تكرار القسم/الحضور/الملخص', () => {
  let list = P.upsert([], { ...P.blankProgram(1), cls: '1APIC-1' });
  assert.equal(list.length, 1);
  assert.ok(P.isDuplicate(list, { ...P.blankProgram(2), cls: '1APIC-1' }));
  assert.ok(!P.isDuplicate(list, list[0]));
  const students = [{ fullName: 'ب', class: '1APIC-1', massar: 'M2' }, { fullName: 'أ', class: '1APIC-1', massar: 'M1' }, { fullName: 'ج', class: 'X' }];
  const st = P.studentsOfClass(students, '1APIC-1');
  assert.deepEqual(st.map((s) => s.name), ['أ', 'ب']);
  const s1 = P.toggleAbsent(list[0].sessions[0], 'أ');
  assert.deepEqual(P.attendanceOf(s1, st), { total: 2, absent: 1, present: 1 });
  list = P.upsert(list, { ...list[0], sessions: list[0].sessions.map((s, i) => (i === 0 ? { ...s, date: '2027-03-15', done: true } : s)) });
  assert.deepEqual(P.summary(list), { classes: 1, sessions: 1, done: 1 });
  assert.equal(P.exportRows(list)[0]['الورشة 1'], '15-03-2027');
  assert.equal(P.filterList(list, { cycle: 'الابتدائي' }).length, 0);
});

test('ورشات المهارات: ورقة الغياب وطباعة البرمجة', () => {
  const p = P.normalize({ id: 'a', cls: '1APIC-1', cycle: 'الابتدائي', sessions: [{ date: '2027-03-15', from: '14:00', to: '16:00', absent: ['أ'] }] });
  const st = [{ name: 'أ', massar: 'M1' }, { name: 'ب<b>', massar: 'M2' }];
  const html = P.attendanceSheetHtml({ program: p, index: 0, students: st, header: { ministry: 'وزارة', directorate: 'م', institution: 'ث', logo: '' } });
  assert.ok(html.includes('الورشة 1') && html.includes('15-03-2027') && html.includes('class="abs"'));
  assert.ok(html.includes('الغائبون:</b> 1'));
  assert.ok(!html.includes('<b>ب<b>') && html.includes('ب&lt;b&gt;'));       // تهريب HTML
  assert.ok(!P.attendanceSheetHtml({ program: p, index: 0, students: st, blank: true }).includes('class="abs"')); // ورقة فارغة
  const sch = P.scheduleHtml({ list: [p], header: {} });
  assert.ok(sch.includes('1APIC-1') && sch.includes('landscape') && sch.includes('15-03-2027'));
});
