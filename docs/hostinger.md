# النقل إلى Hostinger (خطة Unlimited أو Cloud)

الموقع يعمل على Hostinger كتطبيق Node.js عادي: `next build` ثم `next start`. قاعدة البيانات والملفات تبقى على Supabase كما هي.

## ١. إنشاء التطبيق

1. من لوحة Hostinger: Websites ← Add website ← Node.js Web App.
2. اختر «استيراد من GitHub»، ثم المستودع `Omnia-Arafat/nur-albayan`، والفرع الذي تنشر منه.
3. Hostinger يتعرّف على Next.js وعلى pnpm من ملف `pnpm-lock.yaml`. تأكد أن الإعدادات هكذا:
   - Framework: Next.js
   - Node.js version: 22 أو أحدث (24 أفضل، وهو ما كان على Vercel)
   - Build command: `pnpm build:webpack` (نظام خوادم Hostinger أقدم مما يحتاجه Turbopack، فالبناء هناك بـ webpack)
   - Start command: `pnpm start` (يقرأ المنفذ من `PORT` الذي يضعه Hostinger)
   - Output directory: `.next`
   - pnpm: الإصدار 10 (المكتوب في `packageManager`). إن ظهر خطأ في التثبيت فتأكد أن Hostinger يستعمل pnpm 10 لا 8.
4. اختر مركز البيانات الأقرب إلى قاعدة Supabase (كان Vercel في باريس). مركز بعيد يبطئ كل صفحة.

## ٢. متغيرات البيئة

أضفها في Environment variables قبل أول نشر. القيم نفسها التي على Vercel (Project ← Settings ← Environment Variables)، ما عدا عنوان الموقع:

| المتغير | ملاحظة |
|---|---|
| `DATABASE_URL` | رابط Session pooler من Supabase، المنفذ 5432 |
| `DATABASE_POOL_MAX` | اختياري. الافتراضي 3، ولا تتجاوز 5: البناء وإعادة التشغيل يفتحان اتصالات إضافية، والحد ١٥ |
| `NEXT_PUBLIC_SUPABASE_URL` | |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | |
| `SUPABASE_SERVICE_ROLE_KEY` | سرّي. بدونه تتوقف تسجيلات الواجبات وصور البلاغات |
| `AUTH_SECRET` | سرّي، ونفس القيمة القديمة حتى لا تُلغى جلسات الطلاب |
| `NEXT_PUBLIC_SITE_URL` | **إلزامي**: العنوان الجديد، مثل `https://example.com`، بلا `/` في آخره. روابط تسجيل الدخول تُبنى منه |
| `ADMIN_EMAILS` | |
| `AUTH_PROVIDERS` | مثل `google` |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | اختياري |

المتغيرات التي تبدأ بـ`NEXT_PUBLIC_` تُكتب في الكود وقت البناء، فإن غيّرتها أعد النشر.

## ٣. الدومين وتسجيل الدخول

1. اربط الدومين بالتطبيق. عنوان `www` يحوّله الموقع نفسه إلى العنوان المكتوب في `NEXT_PUBLIC_SITE_URL` (من `next.config.ts`)، لأن تسجيل الدخول يعمل على عنوان واحد، ولأن Hostinger يشغّل كل عنوان كعملية مستقلة.
2. Supabase ← Authentication ← URL Configuration:
   - Site URL: العنوان الجديد.
   - Redirect URLs: أضف `https://العنوان-الجديد/**`.
3. إن كان تسجيل الدخول بجوجل مفعّلًا: Google Cloud ← Credentials ← OAuth client ← Authorized JavaScript origins: أضف العنوان الجديد.

## ٤. بعد النشر

- افتح العنوان الرئيسي `/`: يجب أن ينتقل إلى `/ar` على الدومين نفسه، لا إلى localhost.
- سجّل الدخول بجوجل وبالبريد: يجب أن تعود إلى الموقع وأنت داخل.
- افتح درسًا ولعبة، وجرّب واجبًا مسجّلًا.
- بعد كل نشر، الصفحات المفتوحة من قبل قد تحتاج تحديثًا (Vercel كان يُبقي النسخة القديمة؛ هنا لا).
- كل `git push` على الفرع المختار يعيد النشر تلقائيًا.
- اترك مشروع Vercel موقوفًا أو احذفه، حتى لا يتصل الاثنان بقاعدة البيانات معًا (منفذ Supabase يقبل ١٥ اتصالًا فقط).

## حدود الخطة التي تهم هذا الموقع

من صفحات Hostinger الرسمية (ديسمبر ٢٠٢٦)؛ تأكد منها في لوحتك:

- العمليات: ١٢٠ في Unlimited و٢٠٠ في Cloud Startup. تطبيق Next.js الواحد يستهلك نحو ١١. عند تجاوزها يرجع الموقع خطأ 503 مؤقتًا.
- مدة الطلب الواحد: ١٢٠ ثانية.
- لا يستقبل اتصالات WebSocket من الخارج (الموقع لا يحتاجها).

## حد Supabase الشهري

الخطة المجانية تسمح بإخراج ٥ جيجا في الشهر من قاعدة البيانات. لذلك يحفظ الموقع النصوص والدروس والإعدادات ٦ ساعات بدل قراءتها كل مرة:

- تعديل لوحة الإدارة يظهر فورًا.
- تعديل القاعدة من خارج الموقع (استيراد الكتاب، أو أمر SQL) يظهر خلال ٦ ساعات، أو مع النشر التالي.
