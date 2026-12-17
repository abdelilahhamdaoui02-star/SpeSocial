import './safeDom.js';
import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { installPrintFont } from './print/printFont.js';
import { installFirebase } from './services/firebase.js';
import { installStore } from './store/legacyStore.js';
import { applyStoredAppearance } from './settings/settingsLogic.js';
import { installPwa } from './pwa.js';
// المظهر المحفوظ (الوضع الليلي وحجم الخط واللون) قبل أول رسم لتفادي وميض الألوان الافتراضية
try { applyStoredAppearance(document, window.localStorage); } catch (e) { /* التخزين غير متاح */ }
// نبدأ Firebase قبل رسم React وقبل تحميل السكربتات القديمة (كان script-01.js يفعل ذلك)
installFirebase();
// نستمع لأحداث البيانات القديمة قبل أي دخول
installStore();
 installPwa();
// خط الطباعة الموحّد (Simplified Arabic 14/12)
installPrintFont();

createRoot(document.getElementById('root')).render(<App />);
