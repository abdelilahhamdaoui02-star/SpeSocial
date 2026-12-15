// يطبع صفحة HTML مستقلة عبر iframe مخفي (دون نافذة منبثقة قد يحجبها المتصفح)، وينتظر تحميل الشعار قبل الطباعة.
export function printHtml(html, doc = document) {
  const frame = doc.createElement('iframe');
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
  doc.body.appendChild(frame);
  const w = frame.contentWindow;
  w.document.open(); w.document.write(html); w.document.close();
  let done = false;
  const go = () => {
    if (done) return; done = true;
    try { w.focus(); w.print(); } finally { setTimeout(() => frame.remove(), 1500); }
  };
  const imgs = Array.from(w.document.images || []);
  if (!imgs.length || imgs.every((i) => i.complete)) setTimeout(go, 150);
  else { imgs.forEach((i) => { i.onload = i.onerror = () => { if (imgs.every((x) => x.complete)) go(); }; }); setTimeout(go, 1500); }
}

// تحميل الصفحة كملف Word (.doc): Word يفتح HTML مباشرة؛ نضيف مساحات أسماء Office ليُعرض الاتجاه العربي والجداول كما في المعاينة.
export function downloadWord(html, fileName, doc = document) {
  const wrapped = String(html).replace('<html ', '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" ');
  const blob = new Blob(['﻿', wrapped], { type: 'application/msword;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = doc.createElement('a');
  a.href = url; a.download = String(fileName || 'document').replace(/[\\/:*?"<>|]+/g, '-') + '.doc';
  doc.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
