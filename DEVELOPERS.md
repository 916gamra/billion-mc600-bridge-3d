# DEVELOPERS.md — المرجع المعماري والتقني للتطبيق

يقدّم هذا المستند توثيقاً هندسياً شاملاً للشيفرة المصدرية في مشروع **BILLION H 485/140 — MC600AM 3D Armoire & Machine Digital Twin**، موضّحاً الفصل المعماري الصارم بين الطبقات، محركات **Three.js** المستقلة عن معدل التحديث (`60Hz–120Hz+`)، بنية محرر الكابلاج الميداني `v2`، نظام التصميم **Samsung One UI 8**، واستراتيجية الاختبارات الآلية والعمل دون إنترنت (**Offline-First PWA**).

---

## 1. المعمارية وفصل الطبقات (`Layered Architecture`)

تعتمد الشيفرة على 4 طبقات متجهة للداخل فقط (`UI → State/Utils → Three.js Controllers → Immutable Data/Math`):

1. **طبقة المخططات والحقائق المرجعية (`src/data/`)**:
   - مخططات ساكنة وموثّقة خالية من أي اعتماد على DOM أو WebGL.
   - تشمل `cabinet/` (`10` وحدات، `253+` مربطاً، `89` سلكاً مرجعياً، `7` أعطال)، `cablingDocument.ts` (نموذج المستند الميداني `v2` والتحقق والتدقيق والتصدير)، `machineSchema.ts` (`18` تجميعة، أبعاد `Feuillet 5-18`)، `machineSensorWiring.ts` (حساسات `XV` وعلب `JB-01..JB-04`)، و `preventiveMaintenanceCatalog.ts`.
2. **طبقة المنطق النقي والفيزياء وآلات الحالات (`src/state/`, `src/utils/`, `src/three/*State.ts`, `src/three/*Kinematics.ts`, `src/three/routingMath.ts`, `src/three/cablingFilterRules.ts`, `src/three/machineAlerts.ts`, `src/three/worldBounds.ts`)**:
   - دوال نقية (`Pure Functions`) قابلة للاختبار الحتمي عبر `node:test` (`npx --yes tsx --test`) خلال ثوانٍ دون متصفح.
3. **طبقة الرسوميات الثلاثية الأبعاد (`src/three/`)**:
   - التوليد الإجرائي الكامل للمجسمات والأنسجة (`CanvasTexture`) دون ملفات `.glb` أو صور خارجية.
   - 3 متحكمات رئيسية: `CabinetSceneController`، `MachineSceneController`، و **`StudioAssemblySceneController`** (`studioSceneBase.ts`) الذي يوحّد دورة حياة الاستوديوهات الفرعية الستة (`LubePump`, `RadialMotor`, `BakeliteScrew`, `HydraulicCentral`, `Distributor`, `OilThermoregulator`).
4. **طبقة واجهة المستخدم (`src/components/`, `src/App.tsx`)**:
   - مكونات **React 19** وظيفية مع تحميل كسول (`React.lazy`) للفضاءات الثانوية + تحمية هادئة أثناء خمول المتصفح (`scheduleIdleWorkspacePrefetch`).
   - بث القياسات من مشاهد 3D إلى React مخنّق زمنياً (`<= 6–7Hz`) لمنع إعادة تصيير React بتردد 60Hz/120Hz.

---

## 2. هندسة الأداء لمعدلات التحديث العالية (`60Hz → 120Hz / 144Hz`) و WebGL البرمجي

### أ. استقلالية معدل الإطارات (`Frame-Rate Independence`)
تم ضمان تطابق سرعة الفيزياء وتخامد الكاميرا بين شاشات `60Hz` و `90Hz` و `120Hz` و `144Hz` في كافة المتحكمات الثلاثة (`cabinetScene.ts`, `machineScene.ts`, `studioSceneBase.ts`):
- يُحسب فارق الزمن بدقة عالية ويُقيّد ضمن مجال آمن:
  ```ts
  const dt = Math.min(Math.max((now - this.lastFrameTimeMs) / 1000, 0.001), 0.1);
  ```
  الحد الأدنى `0.001s` يمنع القسمة على الصفر أو تجمد الإطارات المتلاحقة على شاشات 120Hz–240Hz، والحد الأعلى `0.1s` يمنع قفزات الفيزياء عند العودة من تبويب خامل.
- تُمرَّر `dt` مباشرة إلى **`OrbitControls.update(dt)`** (مدعومة أصلاً في Three.js r187) بحيث يتلاشى قصور الكاميرا (`dampingFactor = 0.095`) بالمعدل الزمني نفسه تماماً على 60Hz و 120Hz، مع متابعة قيمة الإرجاع `controlsMoved` داخل `needsNextFrame` لإكمال التباطؤ بسلاسة قبل التوقف في وضع التصيير عند الطلب (`On-Demand Rendering`).
- جميع انتقالات زوايا الكاميرا ولسان الكونتاكتورات (`KM1/KM2 Plungers`) تستخدم التخامد الأسي `THREE.MathUtils.damp(current, target, lambda, dt)` بدلاً من `lerp` بثابت إطاري.
- يُحصر `devicePixelRatio` على وحدات GPU إلى `Math.min(window.devicePixelRatio, 2)` للحفاظ على سلاسة 120Hz على شاشات 4K/Retina دون استنزاف Fill-rate.

### ب. الكشف عن التصيير البرمجي (`Software WebGL Guard`)
تقرأ `detectSoftwareWebGL()` (`src/three/webglUtils.ts`) اسم المعالج الرسومي عبر `WEBGL_debug_renderer_info` (لمعالجة `SwiftShader / llvmpipe / WARP`) وتُكيّف **تكلفة التصيير فقط** (دقة البكسل `1.0`، تعطيل الظلال ومضاد التعرج، وجدولة الإطارات عبر `gl.fenceSync` داخل `afterDraw()`). تبقى هندسة المشهد والإضاءة و `RoomEnvironment` IBL مطابقة تماماً لمستخدمي GPU.

### ج. استمرارية سياق WebGL في وضع الشاشة المقسّمة (`Zero-Teardown Split Viewport`)
في `src/App.tsx`، يبقى عنصر `<div ref={canvasMountRef} />` نفسه مُركَّباً (`mounted`) دون تدمير عند التبديل بين **`ARMOIRE`** و **`CABLING_WORKSPACE`** (`isArmoireWebglActive`)، ويقوم `ResizeObserver` داخل `CabinetSceneController` بتعديل أبعاد `WebGLRenderer` ونسبة العرض (`camera.aspect`) تلقائياً مع الحفاظ على سياق WebGL وحالة الكاميرا والأسلاك.

---

## 3. محرر الكابلاج الميداني (`src/data/cablingDocument.ts` + `src/components/Cabling*`)

### أ. نموذج المستند (`CablingDocument v2`)
- **ترقية عكسية آمنة (`v1 → v2`)**: تقبل `parseAndValidateCablingDocument()` ملفات `v1` و `v2` وتملأ الحقول المضافة تلقائياً (`conductorSection`, `cableTag`, `junctionBox`, `sourceOfTruth`, `lastVerifiedAt`, `groupId`, `plantLocation`, `author`, `policy`).
- **التحقق الهندسي الصارم (`validateCablingLink` & `auditCablingDocument`)**:
  - أخطاء حظر (`error`): `SELF_LOOP`, `ENDPOINT_NOT_FOUND`, `VOLTAGE_MISMATCH`, `STRONG_WEAK_NO_ISOLATION`, `DIRECTION_CONFLICT`, `DUPLICATE_LINK`.
  - تحذيرات وملاحظات هندسية (`warning / info`): `SECTION_UNDERSIZED_WARN` (مقطع سلك أصغر من المسموح لـ `220V/380V`)، `FIELD_UNSPECIFIED_WARN`، `RELAY_COIL_POLARITY_WARN`، `EK112T_SINK_INFO`، `MULTI_DROP_INFO` (تفرع عدة أسلاك من نفس البرغي)، و `MISSING_PAIR_WARN` على مستوى المستند (كشف نقص زوج `CAN-H/CAN-L` أو `TC+/TC-` أو أطوار `380V 3Ph`).
- **التخزين والنسخ الاحتياطي المحلي**:
  - `localStorage` للمستند النشط واللقطات المؤرّخة (`loadCablingSnapshots`, `saveCablingSnapshot`, `deleteCablingSnapshot`).
  - التصدير عبر أداة موحّدة `src/utils/fileDownload.ts` بصيغتي JSON (`v2`) و **CSV (RFC-4180 + UTF-8 BOM)**.

### ب. ضبط النبضات الحية (`src/three/cablingFilterRules.ts` & `src/three/cablingEngine.ts`)
- تُعطَّل نبضات الأسلاك المخصّصة تلقائياً في وضع السكون (`!ctx.hasSimulation`) إلا عند التحديد أو التحويم، وتخضع لسياسة `policy.requireVerificationForSimulation` عند تفعيلها بحيث لا تُنشَّط في المحاكاة إلا الروابط الموثّقة ميدانياً (`verified === true`).

---

## 4. نظام التصميم الموحّد وقائمة `OneUiSelect`

- **ثيم مزدوج حقيقي (`Light / Dark`)**: مُفعّل عبر `@custom-variant dark (&:where(.dark, .dark *));` في `src/index.css` وإدارة `src/utils/uiTheme.ts` مع إقران كامل لكل الأسطح والحدود والنصوص لضمان تباين **WCAG AA**.
- **`OneUiSelect` (`src/components/OneUiSelect.tsx` + `src/utils/selectLayout.ts`)**:
  - يستبدل 100% من عناصر `<select>` الأصلية عبر التطبيق (`ControlBar`, `CablingEditorView`, `CablingSpreadsheetTab`, `CablingComponentAuditTabs`).
  - يُصيّر القائمة داخل `document.body` عبر `createPortal` لتفادي القص داخل الجداول والأرصفة القابلة للتمرير.
  - تحسب الدالة النقية `computeDropdownGeometry()` التموضع الذكي: الانقلاب التلقائي للأعلى قرب أسفل الشاشة (مثل شريط `ControlBar`)، ومحاذاة RTL/LTR، وتقييد العرض ضمن هوامش الشاشة (`390px → 2560px`).
  - يدعم 3 أنماط (`field`, `pill`, `compact`)، البحث الحي التلقائي عند `>= 8` خيارات، التجميع (`group`)، مؤشرات الألوان (`VOLTAGE_CLASS_DOT_COLORS`)، والتنقل الكامل بلوحة المفاتيح (`ArrowUp/Down`, `Home/End`, `Enter`, `Escape`).

---

## 5. حدود القاعات وحساسية الكاميرا العالمية (`worldBounds.ts` & `cameraSensitivity.ts`)

- **`WORLD_BOUNDS_CONFIGS`**: يعرّف قاعات عرض فسيحة لجميع الفضاءات الـ 9 مع مدار درون حر `360°` وسماح بميلان الكاميرا لفحص أسفل الآلة والخزانة مع حماية من الـ Gimbal Lock (`maxPolarAngle = Math.PI - 0.14`) وظهور تدريجي للأرضية من الأسفل.
- **`cameraSensitivity.ts`**: يحفظ نسبتي حساسية الحركة والتقريب (`10%–100%`، الافتراضي `50%` = معامل المصنع `1.0×`) ويبث التحديث فورياً عبر حدث مخصّص إلى كافة مثيلات `OrbitControls` النشطة.

---

## 6. جاهزية العمل دون إنترنت (`Offline-First PWA`)

- **`vite.config.ts`**: يستخدم `vite-plugin-pwa` مع **Workbox** (`cleanupOutdatedCaches: true`, `navigateFallback: '/index.html'`, حد تخزين `8 MB` للملف الواحد).
- **أصول نظيفة 100%**: يحتوي `public/assets/aistudio/` حصراً على الـ **78** صورة ومرجعاً الموثّقة والمستخدمة فعلياً في الشيفرة (بعد إزالة 92 ملفاً غير مستخدم بسعة ~56 MB)، دون أي روابط خارجية (`0 external CDN/Font URLs`).
- **`src/utils/offlinePreload.ts` & `src/components/SplashScreen.tsx`**: يفحصان فعلياً تسجيل `Service Worker` و `Cache Storage API` ويعرضان حالة الجاهزية الحقيقية، مع دعم `?autostart=1` لتخطي شاشة الإقلاع في الاختبارات والروابط العميقة.

---

## 7. الاختبارات والتحقق الهندسي (`114 Tests / 15 Suites`)

| ملف الاختبار | نطاق التحقق |
| :--- | :--- |
| `src/data/cabinet/audit.test.ts` | تدقيق المخطط المرجعي للخزانة (الـ 10 وحدات، 89 سلكاً، سلامة المرابط والألوان) |
| `src/data/cablingDocument.test.ts` | مخطط الكابلاج v2، الترقية العكسية من v1، تصدير CSV، Multi-Drop، وكشف الأزواج الناقصة |
| `src/data/machineSchema.test.ts` | المجموعات الـ 3، الـ 18 تجميعة، أطوال أذرع `Single V-Toggle`، الإنترلوك، وتسلسل `Degassing` |
| `src/data/machineSensorWiring.test.ts` | حساسات `XV`، علب التجميع `JB-01..JB-04`، وتوجيه الأنابيب المتعامدة |
| `src/state/cycleMachine.test.ts` | انتقالات `cycleReducer` (6 مراحل)، تتبع مسار الإشارة، وأعداد المرابط |
| `src/three/routingMath.test.ts` | تعامد `90°` لجميع الأسلاك المرجعية ودقة الاستيفاء `sampleRouteAt` |
| `src/three/cablingFilterRules.test.ts` | تصفية الفئات والمكوّنات، منع نبضات السكون، وسياسة التوثيق الميداني |
| `src/three/machineAlerts.test.ts` | أولويات تحذيرات `PLC` (القاذفات، القفل، الباب، المعالجة الحرارية) وأزرار الحل الفوري |
| `src/three/worldBounds.test.ts` | حدود الكاميرا لجميع الفضاءات، حماية أسفل الأرضية، ومدار 360° للخزانة |
| `src/three/assemblies/pipeRoutingMath.test.ts` | تعامد وتوازي الأنابيب والوصلات المرنة وتجنب التداخل الهندسي |
| `src/three/assemblies/*State.test.ts` (5 ملفات) | فيزياء الاستوديوهات الفرعية (مضخة التشحيم، المحرك الشعاعي، اللولب، المحطة الهيدروليكية، الموزعات 4/3، مسخّن الزيت) |
| `src/utils/selectLayout.test.ts` | التموضع الذكي لـ `OneUiSelect`، الانقلاب للأعلى، التقييد على الشاشات الضيقة، البحث والتنقل بلوحة المفاتيح |
| `src/utils/cameraSensitivity.test.ts` | تحويل نسب الحساسية وتخزينها واستعادتها بأمان |
| `src/utils/offlinePreload.test.ts` | تخطي الإقلاع، حساب التقدم، وصياغة رسائل الجاهزية المحلية |
| `src/utils/uiTheme.test.ts` | تبديل وتخزين الوضع الفاتح والداكن |

### أوامر التحقق الإلزامية قبل أي إصدار
```bash
npx --yes tsx --test $(find src -name '*.test.ts' | sort -u)
npx --yes tsc --noEmit --noUnusedLocals --noUnusedParameters
npm run build
```
