// تحميل بيانات المستخدم وحفظ مجموعاتها وقائمة تلاميذه — منقولة من loadUserData/saveUserKey/saveCustomStudents/getCustomStudents في script-10.js (الخطوة 47).
//   deps: { state: { getUser, setProfile }, appData, collectionKeys, storage: { get, set }, local, StudentDb,
//           emit(name, detail?), toast(msg, type), warn, error, log, updateAllLevelSelects() (قوائم الأقسام من src/institution), schedule(fn, ms) }
import { LOGO_CLOUD_MAX } from '../settings/logoLogic.js';
import { seasonKey } from '../season/seasonLogic.js';

const LOGO_SUFFIX = ':institutionLogo';
const LEGACY_LOGO_KEY = 'app:institutionLogo'; // مفتاح localStorage القديم (للمتصفح كله لا لمستخدم بعينه)

export function createUserData(d) {
  const customKey = () => { const u = d.state.getUser(); return u ? 'app:customStudents:' + u : 'app:customStudents'; };

  // الموسم الدراسي النشط (src/season): مجموعات البيانات تُحفظ لكل موسم؛ الملف الشخصي والشعار وقائمة التلاميذ مشتركة بين المواسم
  const season = () => (d.getSeason ? d.getSeason() : undefined);
  const collKey = (user, key) => seasonKey(user, key, season());

  // تحميل مجموعات الموسم النشط فقط (يُستعمل عند الدخول وعند تغيير الموسم)
  async function loadCollections() {
    const user = d.state.getUser();
    const target = season();
    const loaded = {};
    // تحميل متوازي بدلاً من المتسلسل — أسرع بكثير
    await Promise.all(d.collectionKeys.map(async (key) => {
      try {
        const v = await d.storage.get(seasonKey(user, key, target), true);
        loaded[key] = v ? JSON.parse(v) : [];
      } catch { loaded[key] = []; }
    }));
    // إن تغيّر الموسم أثناء التحميل نُهمل هذه النتيجة (تحميل الموسم الجديد هو المعتمد)
    if (target !== season()) return false;
    d.collectionKeys.forEach((key) => { d.appData[key] = loaded[key]; });
    return true;
  }

  // تغيير الموسم: تُفرَّغ المجموعات ثم تُحمَّل مجموعات الموسم المختار (الأرشيف السابق يبقى محفوظاً بمفاتيحه)
  async function switchSeason() {
    d.collectionKeys.forEach((key) => { d.appData[key] = []; });
    d.emit('legacy:data-loaded');
    await loadCollections();
    d.emit('legacy:data-loaded');
  }

  async function loadUserData() {
    const user = d.state.getUser();
    await loadCollections();
    try {
      const v = await d.storage.get(user + ':profile', true);
      d.state.setProfile(v ? JSON.parse(v) : {});
    } catch { d.state.setProfile({}); }
    // قائمة التلاميذ الخاصة بهذا المستخدم
    try {
      const v = await d.storage.get(user + ':customStudents', true);
      if (v) {
        const list = JSON.parse(v);
        d.local.set('app:customStudents:' + user, JSON.stringify(list));
        d.StudentDb.replaceFromCustom(list);
      } else {
        // لا توجد قائمة في Firebase — نفرّغ الذاكرة وlocalStorage لهذا المستخدم
        d.local.remove('app:customStudents:' + user);
        d.StudentDb.clear();
      }
    } catch { /* تُترك القائمة كما هي */ }
    d.emit('legacy:data-loaded');
  }

  async function saveUserKey(key) {
    const user = d.state.getUser();
    if (!user) return false;
    try {
      const jsonStr = JSON.stringify(d.appData[key]);
      // البيانات في الذاكرة صارت محدَّثة الآن؛ نُبلغ واجهة React فوراً دون انتظار اكتمال الحفظ السحابي
      d.emit('legacy:data-changed', { key });
      if (jsonStr.length > 800000) d.toast('⚠️ حجم البيانات كبير — فكر في أرشفة السجلات القديمة', 'warning');
      await d.storage.set(collKey(user, key), jsonStr, true);
      d.emit('legacy:data-changed', { key });
      if (d.isCloud()) d.log('✅ تم الحفظ السحابي: ' + collKey(user, key) + ' (' + Math.round(jsonStr.length / 1024) + 'KB)');
      else d.warn('⚠️ حُفظ محلياً فقط: ' + collKey(user, key));
      return true;
    } catch (e) {
      d.error('❌ فشل الحفظ:', e);
      d.toast('❌ فشل حفظ البيانات — تحقق من اتصالك بالإنترنت', 'error');
      return false;
    }
  }

  // شعار المؤسسة: يُحفظ في Firebase باسم <المستخدم>:institutionLogo (data URL). القيمة الفارغة = حُذف الشعار → الافتراضي.
  // يُستدعى بعد دخول المستخدم؛ d.setLogo(dataUrl | null) يطبّقه على التقارير والإعدادات.
  async function loadLogo() {
    const user = d.state.getUser();
    if (!user || !d.setLogo) return;
    const key = user + LOGO_SUFFIX;
    try {
      let logo = await d.storage.get(key, true);
      if (!logo) {
        // ترحيل مرة واحدة: الشعار كان محفوظاً في المتصفح فقط (app:institutionLogo)؛ ننقله إلى حساب هذا المستخدم في Firebase ثم نحذف نسخة المتصفح
        const old = d.local.get(LEGACY_LOGO_KEY);
        if (old && old.length <= LOGO_CLOUD_MAX) {
          await d.storage.set(key, old, true);
          d.local.remove(LEGACY_LOGO_KEY);
          logo = old;
        }
      }
      d.setLogo(logo || null);
    } catch { d.setLogo(null); }
  }

  // dataUrl = null يحذف الشعار (نكتب قيمة فارغة لأن طبقة التخزين لا تحذف)
  async function saveLogo(dataUrl) {
    const user = d.state.getUser();
    if (!user) return false;
    await d.storage.set(user + LOGO_SUFFIX, dataUrl || '', true);
    d.local.remove(LEGACY_LOGO_KEY); // لا يبقى للشعار نسخة محلية قديمة تعيده بعد الحذف
    return true;
  }

  function getCustomStudents() {
    try { const v = d.local.get(customKey()); return v ? JSON.parse(v) : []; } catch { return []; }
  }

  function saveCustomStudents(list) {
    const user = d.state.getUser();
    d.local.set(customKey(), JSON.stringify(list));
    if (user) d.storage.set(user + ':customStudents', JSON.stringify(list), true).catch(() => {});
    // تحديث الذاكرة مباشرة
    try { d.StudentDb.replaceFromCustom(list); } catch { /* لا شيء */ }
    // قوائم الأقسام من اللائحة الجديدة، وعداد التلاميذ في لوحة القيادة
    try { d.updateAllLevelSelects(); } catch { /* لا شيء */ }
    // عدّاد التلاميذ في لوحة القيادة (نفس ما يبثّه updateDashboardStats)
    d.schedule(() => { try { d.emit('legacy:stats-refresh'); } catch (e) { d.warn('Dashboard stats error:', e); } }, 100);
    d.emit('legacy:students-changed');
  }

  return { loadUserData, loadCollections, switchSeason, saveUserKey, getCustomStudents, saveCustomStudents, loadLogo, saveLogo };
}
