// طباعة صفحات HTML الخاصة بورشات المهارات النفسية والاجتماعية: طباعة/PDF وتحميل Word.
// خط الطباعة Simplified Arabic (عناوين 14 ومتن 12) معرَّف في pswLogic.js؛ هنا منطق الإخراج فقط.

// اسم ملف آمن (يُستعمل لعنوان الصفحة ← اسم ملف PDF المقترح، ولاسم ملف Word)
export const safeName = (n) => String(n || 'document').replace(/[\\/:*?"<>|]+/g, '-');

// يطبع إطار iframe. ضبط title يجعل المتصفح يقترح اسماً مفهوماً عند «حفظ كـ PDF».
export function printFrame(w, title) {
  if (!w) return;
  try { if (title) w.document.title = safeName(title); } catch { /* تجاهل */ }
  const go = () => { w.focus(); w.print(); };
  const fonts = w.document && w.document.fonts;
  if (fonts && fonts.ready && typeof fonts.ready.then === 'function') {
    // ننتظر جاهزية الخطوط قبل الطباعة
    let fired = false;
    const once = () => { if (!fired) { fired = true; go(); } };
    fonts.ready.then(once, once); setTimeout(once, 1500);
  } else go();
}

// يطبع صفحة HTML مستقلة عبر iframe مخفي (دون نافذة منبثقة قد يحجبها المتصفح)، وينتظر تحميل الشعار والخط قبل الطباعة.
export function printHtml(html, doc = document, title) {
  const frame = doc.createElement('iframe');
  frame.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
  doc.body.appendChild(frame);
  const w = frame.contentWindow;
  w.document.open(); w.document.write(html); w.document.close();
  let done = false;
  const go = () => {
    if (done) return; done = true;
    try { printFrame(w, title); } finally { setTimeout(() => frame.remove(), 4000); }
  };
  const imgs = Array.from(w.document.images || []);
  if (!imgs.length || imgs.every((i) => i.complete)) setTimeout(go, 150);
  else { imgs.forEach((i) => { i.onload = i.onerror = () => { if (imgs.every((x) => x.complete)) go(); }; }); setTimeout(go, 1500); }
}

// ══════════════ Word ══════════════
// Word لا يفهم flex ولا grid ولا data:‑URI للصور ولا @page{margin:0}؛ لذا نحوّل صفحة الطباعة إلى مستند Word حقيقي:
//  • نُسقط غلاف الطباعة (.pgw) وكتل /*P*/ ونضع هوامش صفحة Word الفعلية (فتصعد الترويسة إلى أعلى الصفحة)،
//  • نضمّن الشعار كجزء مستقل داخل ملف MHTML بدل data:‑URI، ونحدّد مقاسه بـ width/height،
//  • نثبّت Simplified Arabic (عناوين 14 ومتن 12) على الخط المعقّد (mso-bidi) المستعمل للعربية.
const BODY_RE = /<!--psw:body-->([\s\S]*?)<!--\/psw:body-->/;
const WORD_CSS = `
body,div,p,span,td,th,li,b{font-family:'Simplified Arabic','Traditional Arabic','Arial';mso-bidi-font-family:'Simplified Arabic';font-size:12pt;mso-bidi-font-size:12pt}
h1,h3,h4,th{font-size:14pt;mso-bidi-font-size:14pt;font-weight:bold;mso-bidi-font-weight:bold}
.hd p.tx{font-size:14pt;mso-bidi-font-size:14pt;font-weight:bold;mso-bidi-font-weight:bold;text-align:center}
.hd p.lg{text-align:center}
.cards{display:block}.card{margin:0 0 8pt 0}
.meta span{margin-left:16pt}
`;
const MAX_LOGO = { w: 150, h: 78 };
const EXT = { jpeg: 'jpg', jpg: 'jpg', png: 'png', gif: 'gif', 'svg+xml': 'svg', webp: 'webp' };

const fit = (w, h) => {
  if (!w || !h) return { w: MAX_LOGO.w, h: null };
  const k = Math.min(MAX_LOGO.w / w, MAX_LOGO.h / h, 1);
  return { w: Math.round(w * k), h: Math.round(h * k) };
};

// دالة نقيّة: تحوّل html الطباعة إلى html لـ Word + قائمة أجزاء الصور. dims(src) اختيارية → {w,h} الأبعاد الأصلية.
export function toWordHtml(html, dims) {
  const src = String(html || '');
  const m = BODY_RE.exec(src);
  let body = m ? m[1] : (/<body[^>]*>([\s\S]*)<\/body>/.exec(src) || [, src])[1];
  const title = (/<title>([\s\S]*?)<\/title>/.exec(src) || [, ''])[1];
  const style = ((/<style>([\s\S]*?)<\/style>/.exec(src) || [, ''])[1]).replace(/\/\*P\*\/[\s\S]*?\/\*\/P\*\//g, '');
  const landscape = /size:A4 landscape/.test(src);
  const parts = [];
  body = body.replace(/<img\b[^>]*?\bsrc="([^"]*)"[^>]*>/g, (all, s) => {
    const mm = /^data:image\/([a-z0-9.+-]+);base64,(.+)$/i.exec(s.replace(/&amp;/g, '&'));
    if (!mm) return ''; // مصدر غير مضمَّن لا يظهر في Word
    const type = mm[1].toLowerCase();
    const name = `image${parts.length + 1}.${EXT[type] || 'png'}`;
    parts.push({ name, mime: 'image/' + type, base64: mm[2] });
    const dd = dims ? dims(s) : null;
    const d = fit(dd && dd.w, dd && dd.h);
    return `<img src="${name}" width="${d.w}"${d.h ? ` height="${d.h}"` : ''} alt="">`;
  });
  body = body.replace(/<table(?![^>]*\bdir=)/g, '<table dir="rtl"');
  const page = landscape
    ? '@page WordSection1{size:29.7cm 21cm;mso-page-orientation:landscape;margin:1.5cm 1.5cm 1.5cm 1.5cm}'
    : '@page WordSection1{size:21cm 29.7cm;margin:1.5cm 1.5cm 1.5cm 1.5cm}';
  const out = '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40" lang="ar" dir="rtl">'
    + `<head><meta charset="utf-8"><title>${title}</title><!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:Zoom>100</w:Zoom></w:WordDocument></xml><![endif]-->`
    + `<style>${style}${page}div.WordSection1{page:WordSection1}${WORD_CSS}</style></head>`
    + `<body dir="rtl"><div class="WordSection1" dir="rtl">${body}</div></body></html>`;
  return { html: out, parts };
}

const utf8b64 = (str) => {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(bin);
};
const chunk = (b64) => b64.replace(/(.{76})/g, '$1\r\n');

// ملف MHTML (يفتحه Word كمستند .doc ومعه الصور المضمَّنة)
export function buildMhtml({ html, parts }) {
  const B = '----=_NextPart_psw_workshops';
  const head = ['MIME-Version: 1.0', `Content-Type: multipart/related; type="text/html"; boundary="${B}"`, '', ''].join('\r\n');
  const main = [`--${B}`, 'Content-Type: text/html; charset="utf-8"', 'Content-Transfer-Encoding: base64', 'Content-Location: file:///C:/psw/document.htm', '', chunk(utf8b64(html)), ''].join('\r\n');
  const imgs = parts.map((p) => [`--${B}`, `Content-Type: ${p.mime}`, 'Content-Transfer-Encoding: base64', `Content-Location: file:///C:/psw/${p.name}`, '', chunk(p.base64), ''].join('\r\n')).join('');
  return head + main + imgs + `--${B}--\r\n`;
}

// أبعاد الشعار الأصلية (في المتصفح) لتحديد width/height في Word
const loadDims = (src, doc) => new Promise((res) => {
  try {
    const Img = (doc.defaultView || window).Image;
    const im = new Img();
    im.onload = () => res({ w: im.naturalWidth, h: im.naturalHeight });
    im.onerror = () => res(null);
    im.src = src.replace(/&amp;/g, '&');
    setTimeout(() => res(null), 1500);
  } catch { res(null); }
});

// تحميل الصفحة كملف Word (.doc)
export async function downloadWord(html, fileName, doc = document) {
  const srcs = [...String(html).matchAll(/<img\b[^>]*?\bsrc="(data:[^"]*)"/g)].map((x) => x[1]);
  const dims = new Map();
  await Promise.all(srcs.map(async (s) => { dims.set(s, await loadDims(s, doc)); }));
  const w = toWordHtml(html, (s) => dims.get(s));
  const text = w.parts.length ? buildMhtml(w) : w.html;
  const blob = new Blob(['\ufeff'.repeat(w.parts.length ? 0 : 1), text], { type: 'application/msword' });
  const url = URL.createObjectURL(blob);
  const a = doc.createElement('a');
  a.href = url; a.download = safeName(fileName) + '.doc';
  doc.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}
