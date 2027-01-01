# دليل النشر المستقل ومتغيرات البيئة الاختيارية

يحتوي ملف `.env.example` على متغيري الربط الأساسيين فقط (`MAIN_SITE_URL` و`ALAA_SYNC_API_KEY`) حتى لا يطلب منك AI Studio تعبئة متغيرات إضافية عند كل تشغيل.

عند نقل المنصة مستقبلاً إلى استضافة خارجية أو مشروع Firebase منفصل، يمكنك إضافة أي من المتغيرات الاختيارية التالية في إعدادات البيئة (`Secrets` أو `.env` على الخادم) دون تعديل الكود:

---

## 1. إعدادات الخادم والذكاء الاصطناعي (اختياري / يُحقن تلقائياً في AI Studio)

| المتغير | الوصف |
| :--- | :--- |
| `PORT` | منفذ تشغيل خادم Express (الافتراضي `3000`). |
| `APP_URL` | الرابط العام للتطبيق (`https://sitepilot.alaareklam.com` في الإنتاج). |
| `MAIN_SITE_URL` | رابط الموقع الأم (`https://alaareklam.com`) لتفعيل المزامنة وSSO والدفع. |
| `ALAA_SYNC_API_KEY` | مفتاح المزامنة المشترك مع الموقع الأم (Secrets فقط). |
| `ALAA_SUBSITE_RESTAURANT_ID` | **إلزامي لتجديد الاشتراكات** (`/api/sync/renew-subscription`): معرّف الموقع الفرعي المعتمد لدى `alaareklam.com` (بدونه يعيد المسار الخطأ `503 RESTAURANT_ID_NOT_CONFIGURED`). |
| `GEMINI_API_KEY` | مفتاح Gemini API لتوليد المواقع وترجمة النصوص بالذكاء الاصطناعي (يُحقن من Secrets). |

---

## 2. نقل قاعدة البيانات إلى مشروع Firebase منفصل (اختياري)

في الوضع الحالي يعتمد التطبيق على `firebase-applet-config.json` كإعداد افتراضي. عند النقل لمشروع Firebase جديد، أضف هذه المتغيرات لتجاوز الإعدادات الافتراضية تلقائياً:

### متغيرات الخادم (Server-side)
| المتغير | الوصف |
| :--- | :--- |
| `SUPER_ADMIN_EMAIL` | البريد الإلكتروني المعتمد لحساب المدير العام (Super Admin). |
| `FIREBASE_PROJECT_ID` | معرّف مشروع Firebase الجديد (`projectId`). |
| `FIREBASE_API_KEY` | مفتاح Firebase Web API المستخدم للتحقق من الجلسات على الخادم. |
| `FIREBASE_DATABASE_ID` | معرّف قاعدة بيانات Firestore (مثال: `(default)` أو اسم القاعدة المخصصة). |

### متغيرات الواجهة الأمامية (Vite Client-side)
| المتغير | الوصف |
| :--- | :--- |
| `VITE_SUPER_ADMIN_EMAIL` | بريد المدير العام على الواجهة (يُفضّل مطابقته مع `SUPER_ADMIN_EMAIL`). |
| `VITE_FIREBASE_PROJECT_ID` | معرّف مشروع Firebase (`projectId`). |
| `VITE_FIREBASE_APP_ID` | معرّف تطبيق الويب في Firebase (`appId`). |
| `VITE_FIREBASE_API_KEY` | مفتاح Firebase Web API العام للمتصفح (`apiKey`). |
| `VITE_FIREBASE_AUTH_DOMAIN` | نطاق المصادقة (`authDomain` مثل `project-id.firebaseapp.com`). |
| `VITE_FIREBASE_DATABASE_ID` | معرّف قاعدة Firestore (`firestoreDatabaseId`). |
| `VITE_FIREBASE_STORAGE_BUCKET` | حاوية التخزين (`storageBucket`). |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | معرّف المرسل (`messagingSenderId`). |
| `VITE_FIREBASE_MEASUREMENT_ID` | معرّف تحليلات Google / Firebase (`measurementId` — اختياري). |

---

## 3. الحماية من البوتات في نموذج الحجوزات (اختياري)

تُستخدم لحماية المسار `POST /api/bookings` عبر Cloudflare Turnstile أو Google reCAPTCHA:

| المتغير | الوصف |
| :--- | :--- |
| `TURNSTILE_SITE_KEY` | مفتاح الموقع العام لـ Cloudflare Turnstile. |
| `TURNSTILE_SECRET_KEY` | المفتاح السري للتحقق على الخادم (Secrets فقط). |
| `RECAPTCHA_SITE_KEY` | مفتاح الموقع العام لـ Google reCAPTCHA. |
| `RECAPTCHA_SECRET_KEY` | المفتاح السري للتحقق على الخادم (Secrets فقط). |

---

## 4. التخزين السحابي للصور عبر Cloudinary (اختياري)

يمكن ضبطها من لوحة الإعدادات العامة أو عبر متغيرات البيئة التالية:

| المتغير | الوصف |
| :--- | :--- |
| `VITE_CLOUDINARY_CLOUD_NAME` | اسم حساب Cloudinary. |
| `VITE_CLOUDINARY_UPLOAD_PRESET` | اسم Upload Preset من نوع `Unsigned`. |
| `VITE_CLOUDINARY_ROOT_FOLDER` | المجلد الجذري لصور المواقع الفرعية (الافتراضي `sitepilot/sites`). |

---

## 5. إشعارات المتصفح الفورية Web Push (اختياري)

| المتغير | الوصف |
| :--- | :--- |
| `VAPID_PUBLIC_KEY` | المفتاح العام لإشعارات Web Push. |
| `VAPID_PRIVATE_KEY` | المفتاح الخاص لإشعارات Web Push (Secrets فقط). |
| `VAPID_SUBJECT` | بريد التعريف الرسمي لإرسال الإشعارات (بصيغة `mailto:...`). |

---

## 6. إصدار شهادات SSL عبر Cloudflare (مؤجّل حالياً / اختياري)

| المتغير | الوصف |
| :--- | :--- |
| `CLOUDFLARE_API_TOKEN` | مفتاح Cloudflare API مع صلاحية Custom Hostnames. |
| `CLOUDFLARE_ZONE_ID` | معرّف النطاق (Zone ID) في Cloudflare. |

---

## ملاحظات مهمة قبل النقل المستقبلي
1. لا تنسَ نشر ملف `firestore.rules` على مشروع Firebase الجديد قبل التشغيل العام.
2. يمكنك تصدير نسخة احتياطية كاملة بصيغة JSON في أي وقت من **لوحة الماستر ← النسخ الاحتياطي**.
3. لا تضع أي مفاتيح سرية داخل الكود المصدري أو في المستودع؛ أضفها دائماً في إعدادات **Secrets** على الاستضافة.
