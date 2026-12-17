// خط موحّد للطباعة/PDF وWord: Simplified Arabic — العناوين 14pt والمتن 12pt
// (Simplified Arabic خط نظام يأتي مع Windows/Office، لذا لا حاجة لتحميله من الإنترنت)
const FONT_STACK = "'Simplified Arabic','Traditional Arabic','Arial',sans-serif";
const N = ':not(#_):not(#_)'; // يرفع الأولوية فوق أنماط الأقسام
const TITLES = ['h1', 'h2', 'h3', 'h4', '.nrh-title', '.report-main-title', '.report-section-title', '.section-header', '.banner-title'];
const titles = TITLES.map((t) => `html body ${t}${N}, html body ${t} *${N}`).join(',');

export const PRINT_FONT_CSS =
  `html body, html body *:not(svg):not(svg *)${N}{font-family:${FONT_STACK} !important;mso-bidi-font-family:'Simplified Arabic';font-size:12pt !important;mso-bidi-font-size:12pt}` +
  `${titles}{font-size:14pt !important;mso-bidi-font-size:14pt;font-weight:700 !important}`;

// يضيف الخط إلى مستند HTML كامل (نافذة طباعة أو ملف .doc) قبل </head>
export function withPrintFont(html) {
  const tags = `<style>${PRINT_FONT_CSS}</style>`;
  return html.includes('</head>') ? html.replace('</head>', () => tags + '</head>') : tags + html;
}

// للطباعة المباشرة من الصفحة (window.print): لا يؤثر على الشاشة
export function installPrintFont(doc = document) {
  const s = doc.createElement('style');
  s.textContent = `@media print{${PRINT_FONT_CSS}}`;
  doc.head.appendChild(s);
}
