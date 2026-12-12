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
