# تفعيل الربط — SkillStep
المشروع: https://hfwijbsudwrowoksxxdy.supabase.co
الرابط العام: https://skillstep-pwa-vercel.vercel.app/

## قاعدة البيانات
شغّل الملف database.sql كاملاً في SQL Editor الخاص بالمشروع. إذا أنشأت الجداول سابقاً، لا يحذف هذا الملف بياناتها، ويعيد تطبيق السياسات المحددة للجداول الثلاثة.

## المصادقة
1. Authentication > URL Configuration: اجعل Site URL هو https://skillstep-pwa-vercel.vercel.app
2. أضف https://skillstep-pwa-vercel.vercel.app/ إلى Redirect URLs.
3. تأكد أن Email provider مفعّل. عند تفعيل Confirm email، يحتاج المستخدم لتأكيد بريده. للاستخدام العام اضبط SMTP المناسب وقيود الإرسال.
4. Google: فعل Google provider في Supabase. في Google Cloud Console أنشئ OAuth Web Application وحدد Authorized JavaScript Origin برابط Vercel. حدّد Authorized Redirect URI حسب الرابط المعروض في إعدادات Google لدى Supabase (عادة https://hfwijbsudwrowoksxxdy.supabase.co/auth/v1/callback). احفظ Client ID وClient Secret داخل Supabase فقط؛ لا تنشر Secret في GitHub ولا تضعه في الواجهة.
5. ارفع الملفات المعدلة إلى نفس المستودع الذي يستخدمه Vercel، ثم تأكد من نجاح إعادة النشر.
6. جرّب حساباً حقيقياً بالإيميل، أنشئ مساراً وأنجز مهمة، ثم سجل الخروج والدخول للتحقق من استعادة التقدم. جرّب حساباً ثانياً منفصلاً للتحقق من عدم ظهور بيانات الحساب الأول.

## ما الذي تم
- ربط Supabase JS بالبنية المبدئية وخيار البريد وكلمة المرور، وحفظ الحساب ومساراته ومهامه ونقاطه بشكل مستقل، ونشر عنوان المسار وموضوعاته في المكتبة عند اختيار عام.
- مفتاح Publishable في ملفات الواجهة طبيعي، والحماية الفعلية تعتمد على صلاحيات PostgreSQL وRLS.
- لا يتم تلقائياً نقل بيانات الضيف من المتصفح إلى الحساب. مزامنة الحساب تتطلب الإنترنت.
- حالة المستخدم والنقاط ما زالت قابلة للتعديل من العميل (ليست نظام مكافآت تجارياً موثوقاً). الإدارة والاشتراك المدفوع والذكاء الاصطناعي وتحليل الفيديو ورفع الملفات للخادم ما زالت وظائف تجريبية أو غير مربوطة. Google ينتظر تفعيل المزود. لا تعتمد على هذه النسخة في إدارة المستخدمين أو الدفع.
- اختبارات حسابات حقيقية وتفعيل Google وSMTP لم تنفذ بعد؛ إعدادات Supabase تحتاج التحقق من داخل الحساب.
