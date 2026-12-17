// أيقونة «✨ تنظيم تلقائي» داخل بوابة ورشات المهارات النفسية والاجتماعية:
// تبني مجموعات الورشات وبرمجتها الزمنية تلقائياً وفق المعايير (انظر pswPlanner.js) وتصدّر برمجة التلاميذ.
import { useMemo, useState } from 'react';
import { showToast } from '../ui/toast.js';
import { sortList, labelOf, fmtDate, studentsOfClass } from './pswLogic.js';
import {
  LIMITS, WEEKDAYS, DURATIONS, LEVEL_LABELS, levelOfClass, isCapped, dayName, parseDates, planPrograms, mergePlan,
  countCappedGroups, studentTimetableRows, timetableHtml, slipsHtml,
} from './pswPlanner.js';

const todayIso = () => new Date().toISOString().slice(0, 10);

export default function PswAutoPlanner({ classes, list, students, header, onApply, onPreview, exportXlsx, onClose }) {
  const [sel, setSel] = useState([]);
  const [days, setDays] = useState([]);
  const [start, setStart] = useState(todayIso);
  const [from, setFrom] = useState('09:00');
  const [minutes, setMinutes] = useState(LIMITS.MAX_MINUTES);
  const [order, setOrder] = useState('group');
  const [holidays, setHolidays] = useState('');

  const plan = useMemo(
    () => planPrograms({ classes: sel, days, start, from, minutes, order, excluded: parseDates(holidays) }, students, list),
    [sel, days, start, from, minutes, order, holidays, students, list],
  );
  const cappedNow = useMemo(() => countCappedGroups(sel, students, list), [sel, students, list]);
  const scope = useMemo(() => list.filter((p) => !sel.length || sel.includes(p.cls)), [list, sel]);

  const toggleClass = (c) => {
    if (sel.includes(c)) { setSel(sel.filter((x) => x !== c)); return; }
    if (isCapped(c) && countCappedGroups([...sel, c], students, list) > LIMITS.MAX_GROUPS_LOWER) {
      showToast(`بلغتَ الحد الأقصى: ${LIMITS.MAX_GROUPS_LOWER} مجموعات في الأولى والثانية إعدادي.`, 'error'); return;
    }
    setSel([...sel, c]);
  };
  const toggleDay = (d) => {
    if (days.includes(d)) { setDays(days.filter((x) => x !== d)); return; }
    if (days.length >= LIMITS.MAX_PER_WEEK) { showToast(`حد أقصى ${LIMITS.MAX_PER_WEEK} ورشات في الأسبوع (ورشة في كل يوم).`, 'error'); return; }
    setDays([...days, d].sort());
  };
  const apply = () => {
    if (!plan.ok) return;
    if (plan.replaced.length && !window.confirm(`ستُستبدل برمجة ${plan.replaced.length} مجموعة/قسم مبرمج سابقاً لهذه الأقسام. متابعة؟`)) return;
    onApply(mergePlan(list, plan));
    showToast(`✅ تم إنشاء ${plan.programs.length} مجموعات وبرمجة ورشاتها.`, 'success');
  };
  const rows = () => studentTimetableRows(scope, students);

  return (
    <div className="psw-card">
      <h3>✨ التنظيم التلقائي للمجموعات والبرمجة الزمنية</h3>
      <p style={{ margin: '0 0 12px', fontSize: '.82rem', color: 'var(--text-muted,#6b7280)' }}>
        يقسّم كل قسم مختار إلى مجموعتين متوازنتين، ثم يوزّع الورشات الأربع لكل مجموعة على الأيام التي تحدّدها
        (ورشة في اليوم، {LIMITS.MAX_PER_WEEK} ورشات في الأسبوع كحد أقصى، ومدة الورشة {LIMITS.MAX_MINUTES / 60} ساعتان كحد أقصى).
      </p>

      <label>1) الأقسام
        <span style={{ marginInlineStart: 8, fontWeight: 700, color: cappedNow > LIMITS.MAX_GROUPS_LOWER ? '#b91c1c' : '#2563eb' }}>
          مجموعات الأولى والثانية إعدادي: {cappedNow} / {LIMITS.MAX_GROUPS_LOWER}
        </span>
      </label>
      {classes.length ? (
        <div className="psw-members" style={{ maxHeight: 220 }}>
          {classes.map((c) => {
            const on = sel.includes(c);
            const n = studentsOfClass(students, c).length;
            const block = !on && isCapped(c) && countCappedGroups([...sel, c], students, list) > LIMITS.MAX_GROUPS_LOWER;
            return (
              <label key={c} className={'psw-mem' + (on ? ' on' : '') + (block ? ' off' : '')}>
                <input type="checkbox" style={{ width: 'auto' }} checked={on} onChange={() => toggleClass(c)} />
                <span>{c} <em style={{ fontSize: '.72rem', color: '#6b7280' }}>({n} تلميذ(ة){levelOfClass(c) ? ' — ' + LEVEL_LABELS[levelOfClass(c)] : ''})</em></span>
              </label>
            );
          })}
        </div>
      ) : <div className="psw-empty">استورد لائحة التلاميذ أولاً لتظهر الأقسام.</div>}

      <label style={{ marginTop: 14 }}>2) أيام الورشات (حتى {LIMITS.MAX_PER_WEEK} أيام)</label>
      <div className="psw-bar">
        {WEEKDAYS.map(([d, name]) => (
          <label key={d} className={'psw-mem' + (days.includes(d) ? ' on' : '')} style={{ flex: '0 0 auto' }}>
            <input type="checkbox" style={{ width: 'auto' }} checked={days.includes(d)} onChange={() => toggleDay(d)} /> {name}
          </label>
        ))}
      </div>

      <div className="psw-grid" style={{ marginTop: 14 }}>
        <div><label>3) تاريخ بداية البرمجة</label><input type="date" value={start} onChange={(e) => setStart(e.target.value)} /></div>
        <div><label>ساعة البداية</label><input type="time" value={from} onChange={(e) => setFrom(e.target.value)} /></div>
        <div><label>مدة الورشة (≤ ساعتان)</label>
          <select value={minutes} onChange={(e) => setMinutes(+e.target.value)}>
            {DURATIONS.map((m) => <option key={m} value={m}>{m >= 60 ? `${Math.floor(m / 60)} س${m % 60 ? ' و' + (m % 60) + ' د' : ''}` : `${m} د`}</option>)}
          </select>
        </div>
        <div><label>ترتيب الورشات</label>
          <select value={order} onChange={(e) => setOrder(e.target.value)}>
            <option value="group">كل مجموعة تُكمل ورشاتها الأربع أولاً</option>
            <option value="round">دوري (الورشة 1 للجميع ثم الورشة 2…)</option>
          </select>
        </div>
      </div>
      <div style={{ marginTop: 10 }}>
        <label>تواريخ العطل أو الأيام المستثناة (اختياري — بصيغة 2026-12-25 مفصولة بفاصلة أو سطر)</label>
        <textarea style={{ minHeight: 44 }} value={holidays} onChange={(e) => setHolidays(e.target.value)} placeholder="2026-12-25, 2027-01-01" />
      </div>

      {sel.length > 0 && plan.errors.length > 0 && (
        <div style={{ marginTop: 12, color: '#b91c1c', fontWeight: 700 }}>{plan.errors.map((e) => <div key={e}>⚠️ {e}</div>)}</div>
      )}
      {plan.warnings.length > 0 && <div style={{ marginTop: 8, color: '#b45309' }}>{plan.warnings.map((w) => <div key={w}>ℹ️ {w}</div>)}</div>}

      {plan.ok && (
        <div className="psw-wrap" style={{ marginTop: 12 }}>
          <div style={{ fontWeight: 700, marginBottom: 6 }}>
            معاينة: {plan.programs.length} مجموعات — من {fmtDate(plan.firstDate)} إلى {fmtDate(plan.lastDate)} ({plan.weeks} أسابيع تقريباً)
          </div>
          <table className="psw-t">
            <thead><tr><th>المجموعة</th><th>التلاميذ</th>{[1, 2, 3, 4].map((n) => <th key={n}>الورشة {n}</th>)}</tr></thead>
            <tbody>
              {sortList(plan.programs).map((p) => (
                <tr key={p.id}>
                  <td><b>{labelOf(p)}</b></td><td>{p.members.length}</td>
                  {p.sessions.map((s, k) => <td key={k}><span className="psw-d">{dayName(s.date)}</span><span className="psw-h">{fmtDate(s.date)}</span></td>)}
                </tr>
              ))}
            </tbody>
          </table>
          {plan.replaced.length > 0 && <div style={{ marginTop: 6, fontSize: '.8rem', color: '#7c3aed' }}>⚠ ستُستبدل البرمجة الحالية لهذه الأقسام ({plan.replaced.length}).</div>}
        </div>
      )}

      <div className="psw-bar" style={{ marginTop: 14 }}>
        <button type="button" className="psw-btn ok" disabled={!plan.ok} onClick={apply}>✨ توليد المجموعات وحفظ البرمجة</button>
        <button type="button" className="psw-btn" disabled={!scope.length} onClick={() => exportXlsx(rows(), 'برمجة التلاميذ', 'البرمجة-الزمنية-للتلاميذ')}>⬇ تصدير Excel للتلاميذ</button>
        <button type="button" className="psw-btn" disabled={!scope.length} onClick={() => onPreview(timetableHtml({ programs: scope, students, header }), 'البرمجة-الزمنية-للتلاميذ')}>🖨 جدول المجموعات</button>
        <button type="button" className="psw-btn" disabled={!scope.length} onClick={() => onPreview(slipsHtml({ programs: scope, students, header }), 'استدعاءات-الورشات')}>🧾 استدعاءات فردية</button>
        <button type="button" className="psw-btn" onClick={onClose}>إغلاق</button>
      </div>
      <div style={{ marginTop: 6, fontSize: '.76rem', color: 'var(--text-muted,#6b7280)' }}>
        أزرار التصدير تعمل على البرمجة المحفوظة {sel.length ? 'للأقسام المختارة' : 'لكل الأقسام'} ({scope.length} مجموعة/قسم).
      </div>
    </div>
  );
}
