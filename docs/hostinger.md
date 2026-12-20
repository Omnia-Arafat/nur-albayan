# النقل إلى Hostinger (خطة Unlimited أو Cloud)

الموقع يعمل على Hostinger كتطبيق Node.js عادي: `next build` ثم `next start`. قاعدة البيانات والملفات تبقى على Supabase كما هي.

## ١. إنشاء التطبيق

1. من لوحة Hostinger: Websites ← Add website ← Node.js Web App.
2. اختر «استيراد من GitHub»، ثم المستودع `Omnia-Arafat/nur-albayan`، والفرع الذي تنشر منه.
3. Hostinger يتعرّف على Next.js وعلى pnpm من ملف `pnpm-lock.yaml`. تأكد أن الإعدادات هكذا:
   - Framework: Next.js
   - Node.js version: 22 أو أحدث (24 أفضل، وهو ما كان على Vercel)
   - Build command: `pnpm build`
   - Start command: `pnpm start` (يقرأ المنفذ من `PORT` الذي يضعه Hostinger)
   - Output directory: `.next`

## ٢. متغيرات البيئة

أضفها في Environment variables قبل أول نشر. القيم نفسها التي على Vercel (Project ← Settings ← Environment Variables)، ما عدا عنوان الموقع:

| المتغير | ملاحظة |
|---|---|
| `DATABASE_URL` | رابط Session pooler من Supabase، المنفذ 5432 |
| `DATABASE_POOL_MAX` | اختياري. الافتراضي 3، ويمكن رفعه إلى 8 لأن الخادم هنا واحد |
| `NEXT_PUBLIC_SUPABASE_URL` | |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | |
| `SUPABASE_SERVICE_ROLE_KEY` | سرّي |
| `AUTH_SECRET` | سرّي، ونفس القيمة القديمة حتى لا تُلغى جلسات الطلاب |
| `NEXT_PUBLIC_SITE_URL` | العنوان الجديد، مثل `https://example.com`، بلا `/` في آخره |
| `ADMIN_EMAILS` | |
| `AUTH_PROVIDERS` | مثل `google` |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | اختياري |

المتغيرات التي تبدأ بـ`NEXT_PUBLIC_` تُكتب في الكود وقت البناء، فإن غيّرتها أعد النشر.

## ٣. الدومين وتسجيل الدخول

1. اربط الدومين بالتطبيق، واجعل `www` يحوّل إلى الدومين بلا `www` (أو العكس)، لأن Hostinger يشغّل كل واحد منهما كعملية مستقلة تُحسب من حد العمليات.
2. Supabase ← Authentication ← URL Configuration:
   - Site URL: العنوان الجديد.
   - Redirect URLs: أضف `https://العنوان-الجديد/**`.
3. إن كان تسجيل الدخول بجوجل مفعّلًا: Google Cloud ← Credentials ← OAuth client ← Authorized JavaScript origins: أضف العنوان الجديد.

## ٤. بعد النشر

- افتح الموقع، وسجّل الدخول كمعلم، وافتح درسًا ولعبة.
- كل `git push` على الفرع المختار يعيد النشر تلقائيًا.
- اترك مشروع Vercel موقوفًا أو احذفه، حتى لا يتصل الاثنان بقاعدة البيانات معًا (منفذ Supabase يقبل ١٥ اتصالًا فقط).

## حدود الخطة التي تهم هذا الموقع

- العمليات: ١٢٠ في Unlimited و٢٠٠ في Cloud Startup. تطبيق Next.js الواحد يستهلك نحو ١١. عند تجاوزها يرجع الموقع خطأ 503 مؤقتًا.
- مدة الطلب الواحد: ١٢٠ ثانية.
- لا يستقبل اتصالات WebSocket من الخارج (الموقع لا يحتاجها).
