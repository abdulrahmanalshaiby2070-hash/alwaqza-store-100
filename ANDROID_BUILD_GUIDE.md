# دليل إعداد وبناء تطبيق أندرويد (APK & AAB) لمتجر الوقزة 📱

تم إعداد وضبط مشروع تطبيق **متجر الوقزة** بنجاح للعمل كتطبيق أندرويد هجين، مع ربط إعدادات **Firebase** الرسمية، وتجهيز نظام التوقيع الرقمي الآمن لإصدارات الإنتاج (**Release APK & AAB**) مع مطابقة بصمات SHA-1 و SHA-256.

---

## 🔒 أولاً: إعدادات Firebase وحماية الحزمة

1. **ملف الإعدادات الأساسي**:
   - تم تثبيت ملف `google-services.json` في المسار الصحيح:
     `android/app/google-services.json`
   - اسم الحزمة (Package Name): `com.alwaqzastore.app`
   - معرّف المشروع (Project ID): `gen-lang-client-0569691542`
   - بصمة شهادة الأندرويد المربوطة بـ OAuth في Firebase:
     `71:70:EF:27:32:37:29:3D:46:F0:1B:74:3D:8A:12:B1:FD:7F:14:DB`
2. **Google Services Plugin**:
   - مفعل ومضبوط في `android/build.gradle` و `android/app/build.gradle` لقراءة الإعدادات وبناء موارد Firebase تلقائياً.
3. **سلامة البيانات والمستخدمين**:
   - جميع قواعد Firestore، واجهات التطبيق، بيانات المتجر والمستخدمين لم يتم المساس بها أو تعديلها.

---

## 🔑 ثانياً: متغيرات الأسرار في GitHub Actions (Secrets)

لحماية ملفات التوقيع وكلمات المرور وفق أفضل الممارسات الأمنية، **لا يتم تخزين أي كلمة مرور أو ملف Keystore داخل الكود أو المستودع**.

يتم تمرير الأسرار حصرياً عبر **GitHub Repository Secrets** من خلال المسار:
**GitHub Repository > Settings > Secrets and variables > Actions > New repository secret**

قم بإضافة المتغيرات الخمسة التالية:

| اسم المتغير السري (Secret Name) | الوصف | مثال / القيمة المطلوبة |
| :--- | :--- | :--- |
| `KEYSTORE_BASE64` | محتوى ملف التوقيع `alwaqza-store-release.jks` مرمزاً بصيغة Base64 | ناتج أمر التشفير (انظر أدناه) |
| `KEYSTORE_PASSWORD` | كلمة مرور ملف الـ Keystore التي حددتها عند إنشائه | `********` |
| `KEY_ALIAS` | اسم المفتاح داخل الملف | `alwaqza-store` |
| `KEY_PASSWORD` | كلمة مرور المفتاح الخاص (غالباً نفس كلمة مرور الـ Keystore) | `********` |
| `EXPECTED_RELEASE_CERT_SHA256` | بصمة SHA-256 للمفتاح المضافة إلى Firebase console | مثال: `A1:B2:C3:...` (يقبل بصيغة نقطية أو بدون نقط) |

### 💡 كيفية استخراج قيمة `KEYSTORE_BASE64` من Termux:
في تطبيق Termux حيث يتواجد ملف `alwaqza-store-release.jks`:
```bash
# تشفير الملف إلى Base64 في سطر واحد
base64 -w 0 alwaqza-store-release.jks > keystore_base64.txt

# عرض القيمة لنسخها ولصقها في GitHub Secret
cat keystore_base64.txt
```

### 💡 كيفية استخراج بصمات SHA-1 و SHA-256 من Termux للتأكد:
```bash
keytool -list -v -keystore alwaqza-store-release.jks -alias alwaqza-store
```

---

## ⚙️ ثالثاً: آلية التوقيع الآمن أثناء البناء في GitHub Actions

يقوم سير العمل المؤتمت في `.github/workflows/build-android.yml` بالخطوات التالية بشكل محمي تماماً:
1. **فك الترميز المؤقت**: فك ترميز `KEYSTORE_BASE64` وحفظه في مجلد مؤقت آمن (`${RUNNER_TEMP}/alwaqza-store-release.jks`) خارج مجلد المشروع بالكامل.
2. **التحقق من البصمة الرقمية (Verification)**: فحص بصمة SHA-256 لشهادة المفتاح والتأكد من تطابقها مع `EXPECTED_RELEASE_CERT_SHA256`. في حال وجود أي اختلاف أو محاولة استخدام مفتاح غير مطابق، تفشل عملية البناء فوراً لمنع إصدار تطبيق غير موثوق.
3. **توقيع الحزم**: توجيه Gradle لتوقيع كل من:
   - نسخة الإنتاج **Release APK**
   - حزمة متجر جوجل بلاي **Release AAB (Android App Bundle)**
4. **التنظيف الآمن الفوري (Secure Cleanup)**: حذف وتدمير ملف الـ Keystore المؤقت من بيئة البناء فور الانتهاء حتى لو فشل البناء.
5. **عدم التسريب**: تم تضمين `*.jks`, `*.keystore`, `keystore.properties` في `.gitignore` لمنع رفع أي أسرار عن طريق الخطأ.

---

## 🚀 رابعاً: تشغيل البناء وتحميل ملفات APK و AAB

### 1. عبر GitHub Actions (موصى به للإنتاج):
1. ارفع التغييرات إلى مستودع GitHub الخاص بك.
2. توجه إلى تبويب **Actions** في GitHub.
3. اختر سير العمل: **`Build Android APK & AAB`**.
4. اضغط على **Run workflow** (أو انتظر البناء التلقائي عند الدفع `git push`).
5. بعد نجاح البناء (علامة صح خضراء)، ستجد الملفات جاهزة للتحميل تحت قسم **Artifacts**:
   - `AlWaqza-Store-AAB-Release-GooglePlay`: الملف المطلوب رفعه إلى **Google Play Console**.
   - `AlWaqza-Store-APK-Release`: ملف APK موقع وجاهز للتثبيت والتجربة.
   - `AlWaqza-Store-APK-Debug`: نسخة تجريبية سريعة.

---

## 📝 ملخص الإعدادات المنفذة:
- [x] تثبيت `google-services.json` الأصلي الذي يحتوي على OAuth Client وبصمة شهادة Android.
- [x] ضبط Google Services Plugin في Gradle للتطبيق.
- [x] دعم توقيع Release عبر متغيرات البيئة والأسرار في Gradle.
- [x] تحديث سير عمل GitHub Actions للتحقق التلقائي من بصمة SHA-256 وتنفيذ التوقيع والتحميل.
- [x] حماية ملفات التوقيع والأسرار وإضافتها إلى `.gitignore`.
- [x] الحفاظ بنسبة 100% على كافة إعدادات Firebase والواجهات ووظائف المتجر الحالية.
