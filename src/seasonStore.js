// مخزن الموسم النشط (في الذاكرة فقط): عند كل دخول يبدأ الموسم الجاري حسب التاريخ، فيُفرَّغ كل شيء تلقائياً عند 1 شتنبر
// دون أي إجراء. الاختيار اليدوي لموسم آخر (أرشيف) لا يُحفظ بين الجلسات حتى لا يُكتب في موسم قديم بالخطأ.
import { seasonOfDate } from './seasonLogic.js';

let active = seasonOfDate(new Date());
let version = 0;
const subs = new Set();

export const getActiveSeason = () => active;
export const getSeasonVersion = () => version;
export function setActiveSeason(season) {
  if (season === active) return false;
  active = season;
  version += 1;
  subs.forEach((fn) => fn());
  return true;
}
// عند الدخول/الخروج: العودة للموسم الجاري حسب تاريخ اليوم
export function resetActiveSeason(now = new Date()) { return setActiveSeason(seasonOfDate(now)); }
export function subscribeSeason(fn) { subs.add(fn); return () => subs.delete(fn); }
