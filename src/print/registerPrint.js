// طباعة سجل الأرشيف كجدول (نفس معاينة «سجل الاتصال»): ترويسة المديرية والمؤسسة + جدول + توقيعات.
// كل بوابة تمرّر السجلات الظاهرة (بعد البحث) فتُطبع كما هي في الشاشة.
import { openReport } from '../gates/printModal.js';

const dash = (v) => (v && v !== '—' ? String(v) : '');
const f = (k, l, get) => (get ? { k, l, get } : { k, l, get: (r) => dash(r[k]) });

export const REGISTER_SPECS = {
  interview: { title: 'سجل المقابلات الفردية', fields: [f('studentName', 'اسم التلميذ(ة)'), f('school', 'المؤسسة'), f('level', 'المستوى'), f('interviewDate', 'تاريخ المقابلة'), f('priority', 'الأولوية'), f('currentStatus', 'الحالة')] },
  reintegration: { title: 'سجل الإدماج المدرسي', fields: [f('studentName', 'اسم التلميذ(ة)'), f('school', 'المؤسسة'), f('level', 'المستوى'), f('reintegrationDate', 'تاريخ الإدماج'), f('absenceDuration', 'مدة الانقطاع'), f('priority', 'الأولوية'), f('currentStatus', 'الحالة')] },
  absence: { title: 'سجل التلاميذ الأكثر غياباً', fields: [f('studentName', 'اسم التلميذ(ة)'), f('school', 'المؤسسة'), f('level', 'المستوى'), f('totalHours', 'إجمالي الساعات'), f('unjustifiedHours', 'غير مبررة'), f('priority', 'الأولوية'), f('savedAt', 'تاريخ الحفظ')] },
  specialneeds: { title: 'سجل وضعية الإعاقة', fields: [f('studentName', 'اسم التلميذ(ة)'), f('school', 'المؤسسة'), f('level', 'المستوى'), f('category', 'نوع الوضعية'), f('recordDate', 'تاريخ الفتح'), f('priority', 'الأولوية'), f('currentStatus', 'الحالة')] },
  workshops: { title: 'سجل الورشات والأنشطة', fields: [f('title', 'عنوان الورشة'), f('type', 'النوع'), f('school', 'المؤسسة'), f('date', 'التاريخ'), f('attendance', 'الحضور', (r) => String((parseInt(r.males) || 0) + (parseInt(r.females) || 0))), f('result', 'النتيجة')] },
  violence: { title: 'سجل حالات العنف', fields: [f('studentName', 'اسم التلميذ(ة)'), f('school', 'المؤسسة'), f('aggName', 'الشخص المعنِّف'), f('reportDate', 'تاريخ الإخبار'), f('types', 'نوع العنف', (r) => (r.types || []).join('، ')), f('priority', 'الأولوية')] },
};

export function printRegister(id, rows) {
  const s = REGISTER_SPECS[id];
  openReport(s.title, s.fields, rows || []);
}
