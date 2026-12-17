// خط موحّد للطباعة/PDF وWord: Amiri — العناوين 16pt والمتن 14pt
const URL_AMIRI = 'https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&display=swap';
const N = ':not(#_):not(#_)'; // يرفع الأولوية فوق أنماط الأقسام
const TITLES = ['h1', 'h2', 'h3', 'h4', '.nrh-title', '.report-main-title', '.report-section-title', '.section-header', '.banner-title'];
const titles = TITLES.map((t) => `html body ${t}${N}, html body ${t} *${N}`).join(',');

export const PRINT_FONT_CSS =
  `html body, html body *:not(svg):not(svg *)${N}{font-family:'Amiri','Traditional Arabic',serif !important;mso-bidi-font-family:Amiri;font-size:14pt !important;mso-bidi-font-size:14pt}` +
  `${titles}{font-size:16pt !important;mso-bidi-font-size:16pt;font-weight:700 !important}`;

// يضيف الخط إلى مستند HTML كامل (نافذة طباعة أو ملف .doc) قبل </head>
export function withPrintFont(html) {
  const tags = `<link rel="stylesheet" href="${URL_AMIRI}"><style>${PRINT_FONT_CSS}</style>`;
  return html.includes('</head>') ? html.replace('</head>', () => tags + '</head>') : tags + html;
}

// للطباعة المباشرة من الصفحة (window.print): لا يؤثر على الشاشة
export function installPrintFont(doc = document) {
  const s = doc.createElement('style');
  s.textContent = `@import url('${URL_AMIRI}');@media print{${PRINT_FONT_CSS}}`;
  doc.head.appendChild(s);
}
