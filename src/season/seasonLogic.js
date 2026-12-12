// الموسم الدراسي بالمغرب: يبدأ في 1 شتنبر وينتهي في آخر يوليوز من السنة الموالية (مثال: 01-09-2026 → 20-07-2027).
// منطق نقي بلا DOM ولا تخزين: يُختبر مباشرة (tests/season.test.js).
//
// معرّف الموسم نص بصيغة '2026-2027'.
// التوافق مع البيانات القديمة: موسم BASE_SEASON يحتفظ بأسماء المفاتيح القديمة كما هي (<المستخدم>:<المفتاح>)،
// فلا تُنقل ولا تُحذف أي بيانات موجودة؛ المواسم اللاحقة فقط تأخذ مفتاحاً موسَّماً (<المستخدم>:<الموسم>:<المفتاح>).

export const BASE_SEASON = '2026-2027';
export const SEASON_START_MONTH = 9;   // شتنبر
export const SEASON_END_MONTH = 7;     // يوليوز
export const SEASON_END_DAY = 20;      // نهاية الموسم الرسمية (قابلة للتغيير)
const SEASON_RE = /^(\d{4})-(\d{4})$/;

export const isSeasonId = (s) => {
  const m = SEASON_RE.exec(String(s || ''));
  return !!m && +m[2] === +m[1] + 1;
};

export const seasonId = (startYear) => `${startYear}-${startYear + 1}`;
export const startYearOf = (season) => +SEASON_RE.exec(season)[1];

// موسم تاريخ ما: من 1 شتنبر فصاعداً → موسم السنة نفسها، وقبله → موسم السنة السابقة
export function seasonOfDate(date = new Date()) {
  const m = date.getMonth() + 1;
  const y = date.getFullYear();
  return seasonId(m >= SEASON_START_MONTH ? y : y - 1);
}

export function seasonRange(season) {
  const y = startYearOf(season);
  return { from: `${y}-09-01`, to: `${y + 1}-07-${String(SEASON_END_DAY).padStart(2, '0')}` };
}

const pad = (n) => String(n).padStart(2, '0');
// عرض بصيغة dd-mm-yyyy كما يكتبها المستخدم: «01-09-2026 → 20-07-2027»
export function seasonLabel(season) {
  const y = startYearOf(season);
  return `01-09-${y} → ${pad(SEASON_END_DAY)}-07-${y + 1}`;
}

// الموسم الذي يلي موسماً معيناً
export const nextSeason = (season) => seasonId(startYearOf(season) + 1);

// هل بدأ الاستعداد للموسم الجديد؟ (من 21 يوليوز فصاعداً ما قبل شتنبر يُعرض الموسم القادم في القائمة ليُفتح مبكراً)
export function upcomingSeason(date = new Date()) {
  const cur = seasonOfDate(date);
  const m = date.getMonth() + 1;
  const d = date.getDate();
  const ended = m === 8 || (m === SEASON_END_MONTH && d > SEASON_END_DAY);
  return ended ? nextSeason(cur) : null;
}

// كل المواسم المتاحة من BASE_SEASON إلى الموسم الحالي (+ القادم إن حان وقته)، الأحدث أولاً
export function listSeasons(date = new Date()) {
  const cur = seasonOfDate(date);
  const up = upcomingSeason(date);
  const last = startYearOf(up || cur);
  const first = Math.min(startYearOf(BASE_SEASON), startYearOf(cur));
  const out = [];
  for (let y = last; y >= first; y--) out.push(seasonId(y));
  return out;
}

// مفتاح التخزين: موسم القاعدة (أو غير معرَّف) = المفتاح القديم، وغيره = مفتاح موسَّم
export function seasonKey(user, key, season) {
  if (!season || season === BASE_SEASON) return user + ':' + key;
  return user + ':' + season + ':' + key;
}

// مفتاح localStorage للبيانات التي كانت تُحفظ باسم app:<المفتاح>:<المستخدم> (الغياب الشهري)
export function seasonLocalKey(prefix, user, season) {
  const base = prefix + (user || '');
  if (!season || season === BASE_SEASON) return base;
  return base + ':' + season;
}

// هل الموسم المعروض أرشيفاً (ليس الموسم الجاري)؟
export const isArchiveSeason = (active, date = new Date()) => !!active && active !== seasonOfDate(date) && active !== upcomingSeason(date);
