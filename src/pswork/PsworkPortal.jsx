// بوابة «ورشات المهارات النفسية والاجتماعية» — على طريقة صفحة مسار: برمجة 4 ورشات لكل قسم (تاريخ ووقت)،
// جدول الأقسام المبرمجة، لائحة تلاميذ كل قسم مع تسجيل الغياب لكل ورشة، وتصدير Excel.
// البيانات: المجموعة pswPrograms (تُحفظ لكل موسم دراسي، انظر src/season).
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useCollection, useCurrentPortal, useProfile, useStudents } from '../store/hooks.js';
import { getLogo } from '../settings/logoStore.js';
import { DEFAULT_MINISTRY, directorateOf, institutionOf } from '../institution/institutionLogic.js';
import { downloadWord, printFrame } from './pswPrint.js';
import PswAutoPlanner from './PswAutoPlanner.jsx';
import { classOptions } from '../settings/studentsLogic.js';
import { showToast } from '../ui/toast.js';
import {
  PSW_KEY, CYCLES, MSG, SESSIONS_COUNT, blankProgram, clone, normalize, normalizeAll, canSave, isDuplicate, upsert, guessCycle, GROUPS, labelOf, takenByOthers,
  fmtDate, fmtTime, studentsOfClass, attendanceOf, toggleAbsent, summary, filterList, sortList, exportRows, studentRows,
  attendanceSheetHtml, scheduleHtml, MAX_MEMBERS, rosterOf, toggleMember,
} from './pswLogic.js';

const CSS = `
.psw{direction:rtl;font-family:inherit;color:var(--text,#111827)}
.psw-card{background:var(--surface,#fff);border:1px solid var(--border,#e5e7eb);border-radius:14px;padding:16px;margin-bottom:14px}
.psw-kpis{display:grid;grid-template-columns:repeat(auto-fit,minmax(170px,1fr));gap:12px;margin-bottom:14px}
.psw-kpi{display:flex;align-items:center;justify-content:space-between;gap:10px;background:var(--surface,#fff);border:1px solid var(--border,#e5e7eb);border-radius:14px;padding:14px 16px}
.psw-kpi b{display:block;font-size:1.7rem;line-height:1.1}
.psw-kpi span{font-size:.82rem;color:var(--text-muted,#6b7280)}
.psw-kpi i{font-style:normal;font-size:1.6rem;width:48px;height:48px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:#2563eb;color:#fff}
.psw h3{margin:0 0 12px;font-size:1.05rem}
.psw-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:12px}
.psw label{display:block;font-size:.82rem;font-weight:700;margin-bottom:4px}
.psw input,.psw select,.psw textarea{width:100%;box-sizing:border-box;padding:9px 10px;border:1px solid var(--border,#d1d5db);border-radius:9px;background:var(--surface,#fff);color:inherit;font-family:inherit;font-size:.9rem}
.psw textarea{min-height:70px;resize:vertical}
.psw-bar{display:flex;gap:10px;flex-wrap:wrap;align-items:flex-end}
.psw-bar>div{flex:1;min-width:170px}
.psw-btn{border:none;border-radius:9px;padding:9px 16px;cursor:pointer;font-family:inherit;font-weight:700;font-size:.88rem;background:#e5e7eb;color:#111827}
.psw-btn.pri{background:#2563eb;color:#fff}.psw-btn.ok{background:#16a34a;color:#fff}.psw-btn.dng{background:#dc2626;color:#fff}.psw-btn.sm{padding:5px 10px;font-size:.78rem}
.psw-sess{display:grid;grid-template-columns:70px repeat(3,minmax(110px,1fr)) minmax(130px,1.4fr) 70px;gap:8px;align-items:end;margin-bottom:8px}
.psw-sess .n{font-weight:800;padding-bottom:10px}
.psw-wrap{overflow-x:auto}
.psw-t{width:100%;border-collapse:collapse;font-size:.86rem}
.psw-t th{background:var(--bg,#f3f4f6);padding:10px 8px;text-align:right;border-bottom:2px solid var(--border,#e5e7eb);white-space:nowrap}
.psw-t td{padding:9px 8px;border-bottom:1px solid var(--border,#e5e7eb);vertical-align:top}
.psw-d{display:block;font-weight:700}.psw-h{display:block;font-size:.76rem;color:var(--text-muted,#6b7280)}
.psw-done{display:inline-block;margin-top:3px;background:#16a34a;color:#fff;border-radius:999px;padding:1px 8px;font-size:.7rem}
.psw-acts{display:flex;flex-direction:column;gap:5px;min-width:120px}
.psw-empty{text-align:center;color:var(--text-muted,#6b7280);padding:26px 8px}
.psw-ov{position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:10000;display:flex;align-items:center;justify-content:center;padding:14px}
.psw-box{background:var(--surface,#fff);color:var(--text,#111827);border-radius:16px;max-width:900px;width:100%;max-height:90vh;overflow:auto;padding:18px;direction:rtl}
.psw-abs{background:#fee2e2}
.psw-members{display:grid;grid-template-columns:repeat(auto-fill,minmax(230px,1fr));gap:6px;max-height:320px;overflow:auto;border:1px solid var(--border,#e5e7eb);border-radius:10px;padding:8px}
.psw .psw-mem{display:flex;align-items:center;gap:8px;margin:0;font-weight:400;font-size:.86rem;padding:6px 8px;border-radius:8px;cursor:pointer;border:1px solid transparent}
.psw-mem.on{background:#dbeafe;border-color:#93c5fd;font-weight:700}.psw-mem.off{opacity:.45;cursor:not-allowed}
@media(max-width:700px){.psw-sess{grid-template-columns:1fr 1fr}}
@media print{.psw-ov{position:static;background:none}.psw-box{max-height:none;box-shadow:none}.psw-noprint{display:none!important}}
`;

const exportXlsx = (rows, sheet, file) => {
  try {
    const X = window.XLSX;
    if (!X) throw new Error('XLSX');
    const ws = X.utils.json_to_sheet(rows);
    const wb = X.utils.book_new(); wb.Workbook = { Views: [{ RTL: true }] };
    X.utils.book_append_sheet(wb, ws, sheet);
    X.writeFile(wb, file + '.xlsx');
  } catch (e) { showToast(MSG.EXPORT_FAIL, 'error'); }
};

function StudentsModal({ program, students, header, onSave, onPreview, onClose }) {
  const [p, setP] = useState(() => clone(program));
  const list = useMemo(() => rosterOf(p, students), [students, p]);
  const toggle = (k, name) => setP((cur) => ({ ...cur, sessions: cur.sessions.map((s, i) => (i === k ? toggleAbsent(s, name) : s)) }));
  const stat = (s) => attendanceOf(s, list);
  return (
    <div className="psw-ov" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="psw-box psw" role="dialog" aria-label="لائحة التلاميذ">
        <h3>👥 لائحة تلاميذ القسم {labelOf(p)} ({list.length})</h3>
        <p style={{ margin: '0 0 10px', fontSize: '.82rem', color: 'var(--text-muted,#6b7280)' }}>علّم على الغائبين في كل ورشة؛ يُحسب الحضور تلقائياً.</p>
        {list.length ? (
          <div className="psw-wrap">
            <table className="psw-t">
              <thead>
                <tr><th>#</th><th>الاسم الكامل</th><th>رقم مسار</th>{p.sessions.map((s, k) => <th key={k}>الورشة {k + 1}<span className="psw-h">{fmtDate(s.date)}</span></th>)}</tr>
              </thead>
              <tbody>
                {list.map((st, i) => (
                  <tr key={st.name + i}>
                    <td>{i + 1}</td><td>{st.name}</td><td>{st.massar}</td>
                    {p.sessions.map((s, k) => {
                      const abs = (s.absent || []).includes(st.name);
                      return <td key={k} className={abs ? 'psw-abs' : undefined}><label style={{ margin: 0, fontWeight: 400 }}><input type="checkbox" style={{ width: 'auto' }} checked={abs} onChange={() => toggle(k, st.name)} /> غائب(ة)</label></td>;
                    })}
                  </tr>
                ))}
                <tr>
                  <td colSpan={3}><b>الحاضرون / المجموع</b></td>
                  {p.sessions.map((s, k) => { const a = stat(s); return <td key={k}><b>{a.present}</b> / {a.total}</td>; })}
                </tr>
              </tbody>
            </table>
          </div>
        ) : <div className="psw-empty">{MSG.NO_STUDENTS}</div>}
        <div className="psw-bar psw-noprint" style={{ marginTop: 12 }}>
          <button type="button" className="psw-btn pri" onClick={() => { onSave(normalize(p)); onClose(); }}>💾 حفظ الحضور</button>
          <button type="button" className="psw-btn" onClick={() => exportXlsx(studentRows(p, list), 'التلاميذ', 'تلاميذ-' + labelOf(p))} disabled={!list.length}>⬇ تصدير Excel</button>
          {/* طباعة لائحة الغياب فقط، ورشة بورشة (تعتمد الغياب المعلَّم في النافذة الآن حتى قبل الحفظ) */}
          {p.sessions.map((s, k) => (
            <button key={k} type="button" className="psw-btn" disabled={!list.length}
              onClick={() => onPreview(attendanceSheetHtml({ program: p, index: k, students: list, header }), 'غياب-' + labelOf(p) + '-ورشة-' + (k + 1))}>
              🖨 غياب الورشة {k + 1}
            </button>
          ))}
          <button type="button" className="psw-btn" onClick={onClose}>إغلاق</button>
        </div>
      </div>
    </div>
  );
}


// معاينة قبل الطباعة: الصفحة نفسها التي ستُطبع (iframe)، ومنها الطباعة أو تحميل Word
function PreviewDialog({ html, name, onClose }) {
  const ref = useRef(null);
  const doPrint = () => printFrame(ref.current && ref.current.contentWindow, name); // العنوان = اسم ملف PDF المقترح عند «حفظ كـ PDF»
  return (
    <div className="psw-ov" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="psw-box psw" role="dialog" aria-label="معاينة قبل الطباعة" style={{ maxWidth: 1000 }}>
        <h3>👁️ معاينة قبل الطباعة</h3>
        <iframe ref={ref} title="معاينة" srcDoc={html} style={{ width: '100%', height: '65vh', border: '1px solid var(--border,#d1d5db)', borderRadius: 10, background: '#fff' }} />
        <div className="psw-bar" style={{ marginTop: 12 }}>
          <button type="button" className="psw-btn pri" onClick={doPrint}>🖨 طباعة</button>
          <button type="button" className="psw-btn pri" onClick={doPrint} title="في نافذة الطباعة اختر الوجهة: حفظ كـ PDF">📄 حفظ PDF</button>
          <button type="button" className="psw-btn ok" onClick={() => downloadWord(html, name)}>📝 تحميل Word</button>
          <button type="button" className="psw-btn" onClick={onClose}>إغلاق</button>
        </div>
        <div style={{ marginTop: 6, fontSize: '.76rem', color: 'var(--text-muted,#6b7280)' }}>الطباعة وPDF بخط Simplified Arabic (العناوين 14 والمتن 12) على ورق A4. لحفظ PDF اختر الوجهة «حفظ كـ PDF» في نافذة الطباعة. ملف Word يستعمل خط Simplified Arabic الموجود مع Windows/Office.</div>
      </div>
    </div>
  );
}

// بطاقة «الغياب»: إدخال غياب كل ورشة على حدة + طباعة ورقة الغياب (مسجَّلة أو فارغة)
function AbsenceCard({ list, students, header, onSave, onPreview }) {
  const [id, setId] = useState('');
  const [idx, setIdx] = useState(0);
  const [absent, setAbsent] = useState([]);
  const [markDone, setMarkDone] = useState(true);
  const [note, setNote] = useState('');

  const program = list.find((x) => x.id === id) || null;
  const roster = useMemo(() => (program ? rosterOf(program, students) : []), [program, students]);

  // تغيّر القسم أو الورشة: نحمّل الغياب المسجَّل سابقاً
  useEffect(() => {
    setAbsent(program ? (program.sessions[idx].absent || []).slice() : []);
    setNote('');
  }, [id, idx]); // eslint-disable-line react-hooks/exhaustive-deps

  const att = attendanceOf({ absent }, roster);
  const toggle = (name) => setAbsent((a) => (a.includes(name) ? a.filter((x) => x !== name) : [...a, name]));
  const save = () => {
    if (!program) return;
    const sessions = program.sessions.map((s, i) => (i === idx ? { ...s, absent, done: markDone ? true : s.done } : s));
    onSave({ ...program, sessions });
    setNote('✅ تم حفظ غياب الورشة ' + (idx + 1));
  };
  // الطباعة تعتمد الغياب المعروض الآن (حتى قبل الحفظ)
  const printSheet = (blank) => {
    if (!program) return;
    const p = { ...program, sessions: program.sessions.map((s, i) => (i === idx ? { ...s, absent } : s)) };
    onPreview(attendanceSheetHtml({ program: p, index: idx, students: roster, header, blank }), (blank ? 'ورقة-غياب-فارغة-' : 'ورقة-غياب-') + labelOf(program) + '-ورشة-' + (idx + 1));
  };

  return (
    <div className="psw-card">
      <h3>📝 الغياب</h3>
      <div className="psw-bar">
        <div><label>القسم</label>
          <select value={id} onChange={(e) => setId(e.target.value)}>
            <option value="">— اختر قسماً مبرمجاً —</option>
            {sortList(list).map((p) => <option key={p.id} value={p.id}>{labelOf(p)}</option>)}
          </select>
        </div>
        <div><label>الورشة</label>
          <select value={idx} onChange={(e) => setIdx(+e.target.value)} disabled={!program}>
            {Array.from({ length: SESSIONS_COUNT }, (_, i) => (
              <option key={i} value={i}>الورشة {i + 1}{program && program.sessions[i].date ? ' — ' + fmtDate(program.sessions[i].date) : ''}</option>
            ))}
          </select>
        </div>
      </div>

      {!list.length && <div className="psw-empty">برمّج ورشات قسم أولاً ليظهر هنا.</div>}
      {program && (roster.length ? (
        <>
          <div className="psw-wrap" style={{ marginTop: 12 }}>
            <table className="psw-t">
              <thead><tr><th>#</th><th>الاسم الكامل</th><th>رقم مسار</th><th>غائب(ة)</th></tr></thead>
              <tbody>
                {roster.map((st, i) => {
                  const abs = absent.includes(st.name);
                  return (
                    <tr key={st.name + i} className={abs ? 'psw-abs' : undefined}>
                      <td>{i + 1}</td><td>{st.name}</td><td>{st.massar}</td>
                      <td><input type="checkbox" style={{ width: 'auto' }} checked={abs} onChange={() => toggle(st.name)} aria-label={'غياب ' + st.name} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div style={{ margin: '10px 0', fontWeight: 700 }}>التلاميذ: {att.total} — الحاضرون: {att.present} — الغائبون: {att.absent}</div>
          <label style={{ fontWeight: 400 }}><input type="checkbox" style={{ width: 'auto' }} checked={markDone} onChange={(e) => setMarkDone(e.target.checked)} /> تسجيل هذه الورشة كمنجزة عند الحفظ</label>
          <div className="psw-bar" style={{ marginTop: 10 }}>
            <button type="button" className="psw-btn pri" onClick={save}>💾 حفظ غياب الورشة {idx + 1}</button>
            <button type="button" className="psw-btn" onClick={() => setAbsent([])}>↺ الجميع حاضرون</button>
            <button type="button" className="psw-btn" onClick={() => printSheet(false)}>🖨 طباعة ورقة الغياب</button>
            <button type="button" className="psw-btn" onClick={() => printSheet(true)}>📄 ورقة فارغة</button>
          </div>
          {note && <div style={{ marginTop: 8, fontWeight: 700, color: '#15803d' }}>{note}</div>}
        </>
      ) : <div className="psw-empty">{MSG.NO_STUDENTS}</div>)}
    </div>
  );
}

function PsworkBody() {
  const active = useCurrentPortal() === 'pswork';
  const [items, setItems] = useCollection(PSW_KEY);
  const students = useStudents();
  const profile = useProfile();
  const list = useMemo(() => normalizeAll(items), [items]);
  const [absOpen, setAbsOpen] = useState(false);
  const [autoOpen, setAutoOpen] = useState(false);
  // ترويسة الطباعة: الوزارة والمديرية والمؤسسة والشعار
  const header = () => ({ ministry: DEFAULT_MINISTRY, directorate: directorateOf(profile), institution: institutionOf(profile), logo: getLogo() });
  const classes = useMemo(() => classOptions(students, []), [students]);

  const [form, setForm] = useState(null);          // البرمجة قيد الإضافة/التعديل
  const [modal, setModal] = useState(null);        // قسم تُعرض لائحة تلاميذه
  const [cycle, setCycle] = useState('');
  const [text, setText] = useState('');
  const [msg, setMsg] = useState('');
  const [preview, setPreview] = useState(null);      // { html, name } معاينة قبل الطباعة
  const [memOpen, setMemOpen] = useState(true);   // لوحة اختيار المشاركين: مفتوحة للتحديد، تُطوى بعده إلى أيقونة

  useEffect(() => { if (!active) { setForm(null); setModal(null); setPreview(null); setMsg(''); setAbsOpen(false); setAutoOpen(false); } }, [active]);

  const shown = useMemo(() => sortList(filterList(list, { cycle, text })), [list, cycle, text]);
  const sum = useMemo(() => summary(list), [list]);

  const setField = (k, val) => setForm((f) => ({ ...f, [k]: val }));
  const setSess = (i, k, val) => setForm((f) => ({ ...f, sessions: f.sessions.map((s, x) => (x === i ? { ...s, [k]: val } : s)) }));
  const pickClass = (c) => setForm((f) => ({ ...f, cls: c, cycle: f.cycle || guessCycle(c), members: c === f.cls ? f.members : [] }));
  const pickClassOpen = (c) => { pickClass(c); if (c !== (form && form.cls)) setMemOpen(true); };
  const classList = useMemo(() => (form ? studentsOfClass(students, form.cls) : []), [students, form && form.cls]); // eslint-disable-line react-hooks/exhaustive-deps
  const taken = useMemo(() => (form ? takenByOthers(list, form) : new Map()), [list, form]);
  const pickMember = (name) => { const r = toggleMember(form.members, name); if (r.blocked) { showToast(MSG.MAX_REACHED, 'error'); return; } setField('members', r.members); };

  const save = () => {
    if (!canSave(form)) { setMsg(MSG.CLASS_FIRST); return; }
    if (isDuplicate(list, form)) { setMsg(MSG.DUP); return; }
    if (form.group && !form.members.length) { setMsg(MSG.GROUP_MEMBERS); return; }
    setItems(upsert(list, form));
    setForm(null); setMsg(MSG.SAVED);
    showToast(MSG.SAVED, 'success');
  };
  const del = (id) => { if (window.confirm(MSG.DELETE)) setItems(list.filter((x) => x.id !== id)); };
  const saveAttendance = (p) => setItems(upsert(list, p));

  return (
    <div className="psw">
      <style>{CSS}</style>

      <div className="psw-kpis">
        <div className="psw-kpi"><div><b>{sum.sessions}</b><span>عدد الورشات المبرمجة</span></div><i>📅</i></div>
        <div className="psw-kpi"><div><b>{sum.classes}</b><span>عدد الأقسام</span></div><i>🏫</i></div>
        <div className="psw-kpi"><div><b>{sum.done}</b><span>الورشات المنجزة</span></div><i>✅</i></div>
      </div>

      <div className="psw-card">
        <div className="psw-bar">
          <div><label>السلك</label>
            <select value={cycle} onChange={(e) => setCycle(e.target.value)}>
              <option value="">— الكل —</option>{CYCLES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
          <div><label>بحث (القسم / المستوى / المحور)</label><input type="text" value={text} onChange={(e) => setText(e.target.value)} placeholder="🔍 ابحث..." /></div>
          <button type="button" className="psw-btn ok" onClick={() => { setMsg(''); setMemOpen(true); setForm(blankProgram()); }}>➕ إضافة</button>
          <button type="button" className="psw-btn pri" onClick={() => setAutoOpen((o) => !o)} title="بناء المجموعات والبرمجة الزمنية تلقائياً">{autoOpen ? '✖ إخفاء التنظيم' : '✨ تنظيم تلقائي'}</button>
          <button type="button" className="psw-btn" onClick={() => setAbsOpen((o) => !o)}>{absOpen ? '✖ إخفاء الغياب' : '📝 الغياب'}</button>
          <button type="button" className="psw-btn" disabled={!shown.length} onClick={() => setPreview({ html: scheduleHtml({ list: shown, header: header() }), name: 'برمجة-ورشات-المهارات-النفسية-والاجتماعية' })}>🖨 معاينة وطباعة البرمجة</button>
          <button type="button" className="psw-btn" disabled={!shown.length} onClick={() => exportXlsx(exportRows(shown), 'الورشات', 'ورشات-المهارات-النفسية-الاجتماعية')}>⬇ تصدير</button>
        </div>
        {msg && <div style={{ marginTop: 10, fontWeight: 700, color: msg.startsWith('✅') ? '#15803d' : '#b91c1c' }}>{msg}</div>}
      </div>

      {autoOpen && <PswAutoPlanner classes={classes} list={list} students={students} header={header()} exportXlsx={exportXlsx} onApply={(next) => setItems(next)} onPreview={(html, name) => setPreview({ html, name })} onClose={() => setAutoOpen(false)} />}

      {absOpen && <AbsenceCard list={list} students={students} header={header()} onSave={saveAttendance} onPreview={(html, name) => setPreview({ html, name })} />}

      {form && (
        <div className="psw-card">
          <h3>{list.some((x) => x.id === form.id) ? '✏️ تعديل برمجة قسم' : '➕ برمجة ورشات قسم'}</h3>
          <div className="psw-grid">
            <div><label>القسم *</label>
              {classes.length ? (
                <select value={form.cls} onChange={(e) => pickClassOpen(e.target.value)}>
                  <option value="">— اختر القسم —</option>
                  {form.cls && !classes.includes(form.cls) && <option value={form.cls}>{form.cls}</option>}
                  {classes.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              ) : <input type="text" value={form.cls} onChange={(e) => pickClassOpen(e.target.value)} placeholder="اكتب اسم القسم (أو استورد لائحة التلاميذ)" />}
            </div>
            <div><label>السلك</label>
              <select value={form.cycle} onChange={(e) => setField('cycle', e.target.value)}>
                <option value="">— اختر —</option>{CYCLES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div><label>المجموعة</label>
              <select value={form.group} onChange={(e) => setForm((f) => ({ ...f, group: e.target.value, members: [] }))} title="لتقسيم القسم إلى مجموعتين">
                <option value="">— القسم كاملاً —</option>{GROUPS.map((g) => <option key={g} value={g}>{g}</option>)}
              </select>
            </div>
            <div><label>المستوى</label><input type="text" value={form.level} onChange={(e) => setField('level', e.target.value)} placeholder="مثال: الأولى إعدادي" /></div>
            <div><label>محور الورشات</label><input type="text" value={form.theme} onChange={(e) => setField('theme', e.target.value)} placeholder="مثال: مهارات التواصل" /></div>
          </div>

          {form.cls && !memOpen && (
            <div style={{ marginTop: 14 }}>
              <button type="button" className="psw-btn pri" onClick={() => setMemOpen(true)} title="عرض لائحة التلاميذ وتعديل التحديد">
                👥 التلاميذ المشاركون <span style={{ background: '#fff', color: '#1d4ed8', borderRadius: 999, padding: '1px 9px', marginInlineStart: 6 }}>{form.members.length ? form.members.length : 'الكل'}{form.members.length ? ' / ' + MAX_MEMBERS : ''}</span> ▾
              </button>
            </div>
          )}
          {form.cls && memOpen && (
            <div style={{ marginTop: 14 }}>
              <h3 style={{ marginBottom: 6 }}>👥 التلاميذ المشاركون في المجموعة <span style={{ fontSize: '.85rem', color: form.members.length >= MAX_MEMBERS ? '#b91c1c' : '#2563eb' }}>({form.members.length} / {MAX_MEMBERS})</span></h3>
              <p style={{ margin: '0 0 8px', fontSize: '.8rem', color: 'var(--text-muted,#6b7280)' }}>حدّد التلاميذ المشاركين من لائحة القسم (حد أقصى {MAX_MEMBERS}). إن لم تحدّد أحداً يُعتبر كل تلاميذ القسم مشاركين.</p>
              {classList.length ? (
                <>
                  <div className="psw-bar" style={{ marginBottom: 8 }}>
                    <button type="button" className="psw-btn ok sm" onClick={() => setMemOpen(false)}>✔ تم التحديد</button>
                    <button type="button" className="psw-btn sm" onClick={() => setForm((f) => ({ ...f, members: classList.filter((s) => !taken.has(s.name)).slice(0, MAX_MEMBERS).map((s) => s.name) }))}>تحديد أول {MAX_MEMBERS}</button>
                    <button type="button" className="psw-btn sm" onClick={() => setField('members', [])}>↺ مسح التحديد</button>
                  </div>
                  <div className="psw-members">
                    {classList.map((st, i) => {
                      const on = form.members.includes(st.name);
                      const other = taken.get(st.name);               // محجوز لمجموعة أخرى من القسم
                      const full = (!on && form.members.length >= MAX_MEMBERS) || (!on && !!other);
                      return (
                        <label key={st.name + i} className={'psw-mem' + (on ? ' on' : '') + (full ? ' off' : '')}>
                          <input type="checkbox" style={{ width: 'auto' }} checked={on} disabled={!on && !!other} onChange={() => pickMember(st.name)} />
                          <span>{i + 1}. {st.name}{other && !on ? <em style={{ fontSize: '.72rem', color: '#7c3aed' }}> ({other})</em> : null}</span>
                        </label>
                      );
                    })}
                  </div>
                  <div className="psw-bar" style={{ marginTop: 8 }}>
                    <button type="button" className="psw-btn ok" onClick={() => setMemOpen(false)}>✔ تم التحديد — طيّ اللائحة</button>
                  </div>
                </>
              ) : <div className="psw-empty">{MSG.NO_STUDENTS}</div>}
            </div>
          )}

          <h3 style={{ marginTop: 16 }}>الورشات الأربع</h3>
          {form.sessions.map((s, i) => (
            <div className="psw-sess" key={i}>
              <div className="n">الورشة {i + 1}</div>
              <div><label>التاريخ</label><input type="date" value={s.date} onChange={(e) => setSess(i, 'date', e.target.value)} /></div>
              <div><label>من</label><input type="time" value={s.from} onChange={(e) => setSess(i, 'from', e.target.value)} /></div>
              <div><label>إلى</label><input type="time" value={s.to} onChange={(e) => setSess(i, 'to', e.target.value)} /></div>
              <div><label>العنوان (اختياري)</label><input type="text" value={s.title} onChange={(e) => setSess(i, 'title', e.target.value)} /></div>
              <div><label>منجزة</label><input type="checkbox" style={{ width: 'auto' }} checked={s.done} onChange={(e) => setSess(i, 'done', e.target.checked)} /></div>
            </div>
          ))}
          <div style={{ marginTop: 8 }}><label>ملاحظات</label><textarea value={form.notes} onChange={(e) => setField('notes', e.target.value)} /></div>
          <div className="psw-bar" style={{ marginTop: 12 }}>
            <button type="button" className="psw-btn pri" onClick={save}>💾 حفظ</button>
            <button type="button" className="psw-btn" onClick={() => { setForm(null); setMsg(''); }}>إلغاء</button>
          </div>
        </div>
      )}

      <div className="psw-card psw-wrap">
        {shown.length ? (
          <table className="psw-t">
            <thead>
              <tr><th>القسم</th><th>السلك</th>{Array.from({ length: SESSIONS_COUNT }, (_, i) => <th key={i}>الورشة {i + 1}</th>)}<th>الإجراءات</th></tr>
            </thead>
            <tbody>
              {shown.map((p) => (
                <tr key={p.id}>
                  <td><b>{p.cls}</b>{p.group && <span className="psw-done" style={{ background: '#7c3aed', marginInlineStart: 6 }}>{p.group}</span>}{p.members.length > 0 && <span className="psw-h">👥 {p.members.length} تلميذ(ة) مشارك(ة)</span>}{p.level && <span className="psw-h">{p.level}</span>}{p.theme && <span className="psw-h">{p.theme}</span>}</td>
                  <td>{p.cycle}</td>
                  {p.sessions.map((s, i) => (
                    <td key={i}>
                      {s.date ? <><span className="psw-d">{fmtDate(s.date)}</span><span className="psw-h">{fmtTime(s)}</span>{s.title && <span className="psw-h">{s.title}</span>}</> : <span className="psw-h">—</span>}
                      {s.done && <span className="psw-done">منجزة</span>}
                    </td>
                  ))}
                  <td>
                    <div className="psw-acts">
                      <button type="button" className="psw-btn pri sm" onClick={() => { setMsg(''); setMemOpen(!(p.members && p.members.length)); setForm(clone(p)); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>✏️ تعديل</button>
                      <button type="button" className="psw-btn sm" onClick={() => setModal(p)}>📋 قائمة التلاميذ</button>
                      <button type="button" className="psw-btn dng sm" onClick={() => del(p.id)}>🗑 حذف</button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : <div className="psw-empty">{list.length ? MSG.NO_RESULTS : MSG.EMPTY}</div>}
      </div>

      {modal && <StudentsModal program={modal} students={students} header={header()} onSave={saveAttendance} onPreview={(html, name) => setPreview({ html, name })} onClose={() => setModal(null)} />}
      {preview && <PreviewDialog html={preview.html} name={preview.name} onClose={() => setPreview(null)} />}
    </div>
  );
}

export default function PsworkPortal({ mount }) {
  if (!mount) return null;
  return createPortal(<PsworkBody />, mount);
}
