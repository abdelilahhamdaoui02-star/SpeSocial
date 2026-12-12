// أيقونة تغيير الموسم الدراسي في الشريط العلوي + نافذة اختيار الموسم + شريط تنبيه حين يكون الموسم المعروض أرشيفاً.
// تغيير الموسم يفرّغ البوابات ويحمّل بيانات الموسم المختار؛ أرشيف المواسم السابقة يبقى محفوظاً كما هو.
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useActiveSeason } from './useSeason.js';
import { getBridge } from '../session/sessionBridge.js';
import { listSeasons, seasonLabel, seasonOfDate, upcomingSeason } from './seasonLogic.js';

const CSS = `
#seasonBtn{background:rgba(255,255,255,.12);border:none;border-radius:50%;width:36px;height:36px;display:flex;align-items:center;justify-content:center;font-size:1rem;cursor:pointer;color:#fff;transition:background .2s}
#seasonBtn:hover{background:rgba(255,255,255,.22)}
#seasonBtn.archive{background:#f59e0b;color:#1f2937}
.season-bar{position:sticky;top:0;z-index:900;background:#f59e0b;color:#1f2937;font-weight:700;font-size:.9rem;padding:8px 14px;display:flex;align-items:center;justify-content:center;gap:12px;flex-wrap:wrap;text-align:center}
.season-bar button{background:#1f2937;color:#fff;border:none;border-radius:8px;padding:4px 12px;cursor:pointer;font-family:inherit}
.season-ov{position:fixed;inset:0;background:rgba(0,0,0,.5);z-index:10000;display:flex;align-items:center;justify-content:center;padding:16px}
.season-box{background:var(--surface,#fff);color:var(--text,#111827);border:1px solid var(--border,#e5e7eb);border-radius:16px;max-width:460px;width:100%;max-height:88vh;overflow:auto;padding:20px;direction:rtl;box-shadow:0 12px 40px rgba(0,0,0,.35)}
.season-box h3{margin:0 0 6px;font-size:1.15rem}
.season-box p{margin:0 0 14px;font-size:.85rem;color:var(--text-muted,#6b7280);line-height:1.7}
.season-item{display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;text-align:right;padding:12px 14px;margin-bottom:8px;border-radius:12px;border:2px solid var(--border,#e5e7eb);background:transparent;color:inherit;cursor:pointer;font-family:inherit}
.season-item:hover{border-color:var(--primary,#1d4ed8)}
.season-item.on{border-color:var(--primary,#1d4ed8);background:rgba(29,78,216,.08)}
.season-item b{display:block;font-size:1rem}
.season-item small{color:var(--text-muted,#6b7280)}
.season-tag{font-size:.72rem;border-radius:999px;padding:2px 10px;background:#16a34a;color:#fff;white-space:nowrap}
.season-tag.old{background:#64748b}
.season-tag.new{background:#2563eb}
.season-close{margin-top:6px;width:100%;padding:10px;border-radius:10px;border:1px solid var(--border,#e5e7eb);background:transparent;color:inherit;cursor:pointer;font-family:inherit}
`;

async function choose(season) {
  const b = getBridge();
  if (b && b.switchSeason) await b.switchSeason(season);
}

function SeasonModal({ onClose }) {
  const active = useActiveSeason();
  const now = new Date();
  const current = seasonOfDate(now);
  const upcoming = upcomingSeason(now);
  const [busy, setBusy] = useState(false);

  const pick = async (s) => {
    if (busy) return;
    if (s !== active) {
      const msg = s === current || s === upcoming
        ? `الانتقال إلى الموسم ${s}؟`
        : `فتح أرشيف الموسم ${s}؟ ستظهر بياناته في البوابات وأي تعديل سيُحفظ في ذلك الموسم.`;
      if (!window.confirm(msg)) return;
      setBusy(true);
      try { await choose(s); } finally { setBusy(false); }
    }
    onClose();
  };

  return createPortal(
    <div className="season-ov" onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="season-box" role="dialog" aria-label="الموسم الدراسي">
        <h3>📅 الموسم الدراسي</h3>
        <p>يبدأ الموسم في 1 شتنبر وينتهي في أواخر يوليوز. عند دخول موسم جديد تظهر البوابات فارغة، ويبقى أرشيف كل موسم محفوظاً ويمكن فتحه من هنا.</p>
        {listSeasons(now).map((s) => (
          <button key={s} type="button" className={'season-item' + (s === active ? ' on' : '')} disabled={busy} onClick={() => pick(s)}>
            <span><b>موسم {s}</b><small>{seasonLabel(s)}</small></span>
            {s === current ? <span className="season-tag">الموسم الجاري</span>
              : s === upcoming ? <span className="season-tag new">الموسم القادم</span>
              : <span className="season-tag old">أرشيف</span>}
          </button>
        ))}
        <button type="button" className="season-close" onClick={onClose}>إغلاق</button>
      </div>
    </div>,
    document.body,
  );
}

// الزر داخل شريط المستخدم
export function SeasonButton() {
  const active = useActiveSeason();
  const [open, setOpen] = useState(false);
  const archive = active !== seasonOfDate(new Date()) && active !== upcomingSeason(new Date());
  return (
    <>
      <style>{CSS}</style>
      <button id="seasonBtn" type="button" className={archive ? 'archive' : undefined} onClick={() => setOpen(true)} title={'الموسم الدراسي: ' + active}>📅</button>
      {open && <SeasonModal onClose={() => setOpen(false)} />}
    </>
  );
}

// شريط تنبيه أعلى الصفحة حين لا يكون الموسم المعروض هو الجاري
export function SeasonBanner() {
  const active = useActiveSeason();
  const [open, setOpen] = useState(false);
  const now = new Date();
  const current = seasonOfDate(now);
  if (active === current || active === upcomingSeason(now)) return null;
  return createPortal(
    <div className="season-bar">
      <span>📦 أنت تعرض أرشيف الموسم {active} — الموسم الجاري هو {current}</span>
      <button type="button" onClick={async () => { await choose(current); }}>العودة إلى الموسم الجاري</button>
      <button type="button" onClick={() => setOpen(true)}>المواسم</button>
      {open && <SeasonModal onClose={() => setOpen(false)} />}
    </div>,
    document.body,
  );
}
