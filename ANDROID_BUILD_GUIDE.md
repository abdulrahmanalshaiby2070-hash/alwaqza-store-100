# دليل إعداد وبناء وتحديث تطبيق أندرويد (APK & AAB) لمتجر الوقزة 📱

تم ضبط نظام الإصدارات والتوقيع والتحديث المباشر لتطبيق **متجر الوقزة** بشكل دائم واحترافي لضمان قبول تحديثات Android فوق النسخة المثبتة حالياً مباشرةً دون تعارض في الحزمة أو فقدان لبيانات المستخدمين وإعداداتهم.

---

## 🔒 أولاً: الثوابت المحمية (Package Name & Firebase & Keystore)

1. **اسم الحزمة الثابت (Package Name / Application ID):**
   - مثبت نهائياً في جميع ملفات المشروع على: `com.alwaqzastore.app`
   - يتم التحقق منه تلقائياً قبل كل بناء وقبل نشر ملف APK.
2. **مفتاح التوقيع الأصلي (Original Release Keystore):**
   - يتم استخدام نفس ملف التوقيع الأصلي المحفوظ في GitHub Secrets (`alwaqza-store-release.jks`) دون إنشاء أو استبدال أي مفتاح.
   - البصمة الأصلية المعتمدة والمطابقة لملف `android/app/google-services.json`:
     `SHA-1: 71:70:EF:27:32:37:29:3D:46:F0:1B:74:3D:8A:12:B1:FD:7F:14:DB`
   - أي محاولة لبناء إصدار Release بدون أسرار التوقيع الصحيحة أو بمفتاح مختلف تفشل فوراً قبل البناء وقبل النشر.
3. **إعدادات Firebase و Google Sign-In:**
   - ملف `android/app/google-services.json` وإعدادات Firebase/Auth و Capacitor WebView (`androidScheme: https`, `allowBackup: true`) محفوظة كما هي تماماً لضمان استمرار تسجيل الدخول والاحتفاظ بقاعدة البيانات المحلية وإعدادات التطبيق عند التحديث.

---

## 🔢 ثانياً: نظام التسلسل التلقائي للإصدارات (versionCode & SemVer)

يعتمد النظام على ملف الأساس `version.json` وسجل الوسوم الناجحة في GitHub (`android-v<SemVer>-vc<versionCode>`):

1. **`versionCode` التلقائي (Monotonic):**
   - يزداد تلقائياً بمقدار `+1` مع كل عملية بناء **ناجحة** فقط على GitHub Actions.
   - في حال فشل أي خطوة في البناء أو التحقق، لا يتم تسجيل وسم الإصدار ولا يضيع التسلسل.
   - يتم منع التكرار أو التناقص برمجياً في كل من `scripts/resolve-android-version.mjs` و `android/app/build.gradle` و `scripts/verify-apk-update.sh`.
   - *(اختياري)* إذا كان على جهازك نسخة مثبتة مسبقاً برقم `versionCode` أعلى، يمكنك إضافة متغير مستودع في GitHub Variables باسم `MIN_ANDROID_VERSION_CODE` (أو إدخاله في `workflow_dispatch`) ليبدأ التسلسل فوقه مباشرة.
2. **`versionName` وفق Semantic Versioning (`MAJOR.MINOR.PATCH`):**
   - يزداد تلقائياً بمقدار `patch` (`1.0.0` ← `1.0.1` ← `1.0.2`...) مع كل دفع (Push).
   - عند التشغيل اليدوي عبر **Run workflow** يمكنك اختيار نوع الترقية: `patch` أو `minor` أو `major`.

---

## 🔑 ثالثاً: إعدادات GitHub Secrets و صلاحيات Workflow

### 1. الأسرار المطلوبة في GitHub Repository Secrets
من المسار: **Settings > Secrets and variables > Actions > New repository secret**:

| اسم المتغير السري (Secret Name) | الوصف | القيمة المطلوبة |
| :--- | :--- | :--- |
| `KEYSTORE_BASE64` | ملف التوقيع الأصلي مرمزاً بـ Base64 | محتوى `alwaqza-store-release.jks` |
| `KEYSTORE_PASSWORD` | كلمة مرور ملف Keystore | كلمة المرور الأصلية |
| `KEY_ALIAS` | اسم المفتاح داخل الملف | `alwaqza-store` |
| `KEY_PASSWORD` | كلمة مرور المفتاح الخاص | كلمة المرور الأصلية |
| `EXPECTED_RELEASE_CERT_SHA256` | بصمة SHA-256 للمفتاح الأصلي | اختياري كتحقق إضافي بجانب SHA-1 الإلزامي |

### 2. صلاحيات كتابة الوسوم والإصدارات (مهم لتسلسل `versionCode`)
من المسار: **Settings > Actions > General > Workflow permissions**:
- فعّل الخيار: **Read and write permissions** ثم اضغط **Save**.
- هذا يسمح لسير العمل بتسجيل وسم الإصدار (`android-vX.Y.Z-vcN`) ونشر **GitHub Release** تلقائياً بعد نجاح التحقق من الـ APK، مما يضمن زيادة `versionCode` بدقة في كل إصدار لاحق.

---

## 🛡️ رابعاً: فحوصات ما قبل النشر (Pre-Publish Verification)

قبل رفع أو نشر أي ملف APK يتم تشغيل السكربت `scripts/verify-apk-update.sh` باستخدام أدوات Android SDK الرسمية (`aapt2` و `apksigner`) للتحقق من:
1. تطابق اسم الحزمة تماماً مع `com.alwaqzastore.app`.
2. ارتفاع `versionCode` مقارنة بالإصدار السابق وصحة صيغة `versionName` (SemVer).
3. صلاحية التوقيع الرقمي (v1 + v2 Signing Schemes).
4. تطابق بصمة شهادة التوقيع داخل الـ APK (`SHA-1` و `SHA-256`) مع المفتاح الأصلي ومع آخر APK منشور في GitHub Releases.
5. حذف ملف Keystore المؤقت فور الانتهاء (`shred -u`).

---

## 📲 خامساً: التثبيت والتحديث المباشر على أندرويد

1. بعد نجاح سير العمل `Build Android APK & AAB`، قم بتحميل ملف **`AlWaqza-Store-v...-release.apk`** من قسم **Releases** في GitHub أو من **Artifacts (`AlWaqza-Store-APK-Release`)**.
2. افتح الملف على هاتفك واضغط **تثبيت (Install)**.
3. سيظهر نظام Android خيار **تحديث التطبيق الحالي (Update)** مباشرة مع الحفاظ الكامل على تسجيل الدخول، قاعدة البيانات المحلية، السلة، وكافة الإعدادات.
