// تصفية الأرشيف بالشهر: حقل شهر بجانب زر الطباعة، يظهر السجلات المسجَّلة في الشهر المختار فقط، ويمكن تغييره أو إلغاؤه (الكل).
// الافتراضي هو الشهر الحالي. السجل بلا تاريخ صالح يُنسب إلى شهر إنشائه (id = وقت الإنشاء بالملّي ثانية).
import { useState } from 'react';

const pad = (n) => String(n).padStart(2, '0');
export const currentMonth = (now = new Date()) => now.getFullYear() + '-' + pad(now.getMonth() + 1);

export function entryMonth(e, field) {
  const v = String((e && e[field]) || '');
  if (/^\d{4}-\d{2}/.test(v)) return v.slice(0, 7);
  const t = Number(e && e.id);
  if (t > 1e12) { const d = new Date(t); return currentMonth(d); }
  return '';
}

// month فارغ = كل الأشهر
export const byMonth = (rows, month, field) => (month ? rows.filter((e) => entryMonth(e, field) === month) : rows);

export function useMonthFilter() {
  return useState(() => currentMonth());
}

export function MonthFilter({ value, onChange }) {
  return (
    <span className="month-filter" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }} title="عرض سجلات شهر محدد فقط">
      <input type="month" value={value} onChange={(e) => onChange(e.target.value)} aria-label="تصفية الأرشيف بالشهر"
        style={{ padding: '4px 8px', border: '1.5px solid #cbd5e1', borderRadius: 6, fontFamily: "'Cairo',sans-serif", fontSize: '0.78rem', background: '#fff' }} />
      {value ? <button type="button" className="btn-sm btn-sm-outline" onClick={() => onChange('')} title="إظهار كل الأشهر">كل الأشهر</button>
        : <button type="button" className="btn-sm btn-sm-outline" onClick={() => onChange(currentMonth())}>الشهر الحالي</button>}
    </span>
  );
}
