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
