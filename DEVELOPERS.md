# DEVELOPERS.md — البنية البرمجية والتصميم الهندسي للتطبيق

يقدم هذا المستند شرحاً معمارياً وتقنياً مفصلاً للشيفرة المصدرية في مشروع **BILLION H 485/140 — MC600AM 3D Armoire & Machine Digital Twin**، موضحاً طبقات الفصل المعماري، هياكل البيانات، آلات الحالات (`Finite-State Machines`)، المحاكاة الحركية للآلة، ومحركات الرسوميات **Three.js**.

---

## 1. الفلسفة المعمارية (`Architectural Separation`)

يعتمد التطبيق على فصل صارم بين **4 طبقات مستقلة** لمنع تداخل منطق الحسابات الهندسية مع دورة حياة واجهة المستخدم أو كائنات **WebGL**:

1. **طبقة المخططات والحقائق المرجعية (`src/data/`)**: تعريفات ساكنة وموثّقة (`Immutable Schemas`) تشمل الأبعاد، الإحداثيات المحلية، المرابط، الأسلاك، الأعطال، ونقاط الصيانة.
2. **طبقة الحالات النقية والفيزياء الحركية (`src/state/` & `src/three/machineKinematics.ts` & `src/three/routingMath.ts`)**: دوال نقية (`Pure Functions`) خالية من أي اعتماد على **React** أو **DOM** أو **Three.js**، مما يسمح باختبارها مباشرة عبر **`node:test`** والتحقق من ثوابتها الهندسية رياضياً.
3. **طبقة التوليد الإجرائي ومحركات العرض (`src/three/`)**: بناء المجسمات والأنسجة (`CanvasTexture`) وإدارة دورة حياة **`WebGLRenderer`** والـ **`Raycaster`** وتحرير الموارد الرسومية (`dispose()`).
4. **طبقة العرض والتفاعل (`src/components/` & `src/App.tsx`)**: مكونات **React 19** وظيفية تستقبل لقطات الحالة المخنّقة زمنياً (`Throttled Telemetry`) دون إعادة تصيير (`Re-render`) بتردد 60Hz.

---

## 2. تفاصيل الوحدات البرمجية الرئيسية

### أ. مخطط الخزانة الكهربائية (`src/data/cabinetSchema.ts`)
يمثل هذا الملف مصدر الحقيقة الوحيد للخزانة الكهربائية عبر الكائن **`CABINET_SCHEMA`** (`CabinetSchema`):
- **الأنواع الأساسية**:
  - `CircuitDomain`: يميز بين `'CONTROL_WEAK'` (إشارات 24V/التناسب)، `'POWER_RELAY'` (عزل الترحيل `EK112T` و `KM1/KM2`)، و `'STRONG_ELECTRIC'` (قدرة `380V/400V` وقاطع `DPX³ 160` والموزع و `VFD-VJ`).
  - `RoutingCorridor`: يحدد **29 ممراً هندسياً** صريحاً تضمن عدم تداخل أسلاك التحكم مع أسلاك القدرة.
  - `CabinetComponent` & `CabinetPin`: يضم **8 وحدات** تحتوي على **228 مربطاً** بإحداثيات محلية دقيقة (`offset: Vec3Tuple`)، وجه التثبيت (`side`)، نطاق الربط (`CABINET_PACK` أو `MACHINE_FIELD`)، وملاحظات الصيانة والتحذير الكهربائي.
- **الدوال المساعدة**:
  - `getPinWorldPosition(component, pin)`: تحسب الموقع العالمي لأي مربط بجمع موقع الوحدة والإزاحة المحلية.
  - `findComponentById`, `findPin`, `findWireById`, `getWiresForPin`: استعلامات فورية للربط بين النموذج ثلاثي الأبعاد ولوحة الفحص.

### ب. مخطط الآلة الهندسي (`src/data/machineSchema.ts`)
يُعرّف أبعاد ومكونات آلة **BILLION H 485/140** انطلاقاً من المرجع الهندسي **`Feuillet 5-18`**:
- **`MACHINE_DIMENSIONS`**: ثوابت إحداثية موحدة (`floorY`, `baseTopY`, `axisY = 2.74`, `tieBarHalfY/Z`, ومحطات المحور الطولي `X` من `-6.42` عند أسطوانة الغلق إلى `+6.42` عند نهاية المحرك الهيدروليكي للبريمة) بحيث تتطابق الصفيحتان الثابتتان والأعمدة والركبة وعربة الحقن دون أي فجوات.
- **`MACHINE_GROUPS`**: يربط الكود المنطقي بمجموعات **Three.js** الثلاث المستقلة (`baseGroup`, `clampingGroup`, `injectionGroup`).
- **`MACHINE_PARTS`**: يصف **18 تجميعة فرعية** (`MachinePartSpec`) مع ربط كل تجميعة بزاوية الكاميرا المثلى (`MachineCameraPresetId`) ونقاط الصيانة الدورية (`MaintenancePointRef`).

### ج. محرك توجيه الأسلاك المتعامد (`src/three/routingMath.ts` & `src/three/cablingEngine.ts`)
- **`computeOrthogonalRoute(wire, fromWorld, toWorld, channels)`**:
  - يحول أي اتصال ثنائي بين مربطين إلى سلسلة نقاط متعامدة حصرياً (`OrthogonalRoute`) عبر ممرات الخزانة (`trunkY`, `trunkX`) مع إزاحة الحارات (`laneOffset`) وطبقات العمق (`zLayer`) لتفادي التصادم البصري بين الأسلاك المتوازية.
  - توفر دالة **`isStrictlyOrthogonal(route)`** تحققاً رياضياً من أن كل قطعة بين نقطتين تتغير على محور واحد فقط (`Δx`, `Δy`, أو `Δz`)، وتُستخدم دالة **`sampleRouteAt(route, t)`** للاستيفاء الخطي لموقع نبضات الإشارة.
- **`CablingEngine`**:
  - ينشئ أسطوانات الأسلاك ومفاصل الانحناء (`elbowSphereGeo`) وأغلفة التقاط غير مرئية عريضة (`HIT_RADIUS = 0.068`) لتسهيل النقر بالماوس دون تضخيم السمك البصري للسلك (`WIRE_RADIUS = 0.022`).
  - يعيد استخدام كائنات الرياضيات المؤقتة (`_vecA`, `_vecB`, `_dir`, `_mid`, `_quat`) خارج حلقة الإطارات لمنع استهلاك الذاكرة (`Zero GC Pressure`)، ويدير تحريك 3 كرات نبض مضيئة (`PULSES_PER_WIRE = 3`) لكل سلك منشّط.

### د. التوليد الإجرائي لعتاد الخزانة (`src/three/hardwareBuilders.ts`)
- يبني **`buildCabinetHardware(schema)`** المجسمات ثلاثية الأبعاد لجميع الوحدات الثماني مع خرائط إضاءة **LED** ومرابط تفاعلية ومضخمات **Contactor Plunger** قابلة للتحريك في `KM1` و `KM2`.
- **`createMc600FaceplateTexture`**: تولّد نسيج واجهة **PORCHESON MC600AM** عالي الدقة على `Canvas` مع الحفاظ التام على هندسة البراغي والمقابس وشعار `PORCHESON MC600AM` وإضافة مسميات الملحق السادس (**Appendix 6 — p. 86**) لجميع المداخل (`X00–X37`) والمخارج (`Y00–Y32`) وإشارات التناسب (`P1 Pressure`, `F1 Speed`, `P2 Back Press.`) بمحاذاة دقيقة بجانب الإطارات الحاجزة.
- تتبع كافة الأشكال (`BufferGeometry`) والمواد (`Material`) والأنسجة (`Texture`) لتحريرها بالكامل عند إغلاق المشهد (`dispose()`).

### هـ. آلة الحالات لدورة الخزانة (`src/state/cycleMachine.ts`)
- نموذج حالة صريح (`CycleStepId: 0 | 1 | 2 | 3 | 4 | 5 | 6`) عبر **`cycleReducer`** يدعم الأفعال: `PLAY`, `PAUSE`, `STEP_NEXT`, `STEP_PREV`, `JUMP_STEP`, `RESET`, `TICK_COMPLETE`.
- **`traceSignalPath(startWireId, schema)`**: خوارزمية اجتياز بياني (`Graph Traversal`) تتبع الإشارة من أي سلك أو مربط محدد عبر الروابط المتصلة داخل المكونات لكشف الدائرة الكاملة.

### و. الحل الحركي للركبة والتنفيس وإنترلوك الآلة (`src/three/machineKinematics.ts`)
ملف حسابي صرف يدير الفيزياء الميكانيكية ومنطق الـ **PLC** لآلة **BILLION H 485/140**:
1. **`solveVToggleGeometry(clampProgress, mainCylRetract)`**:
   - يحسب بدقة مثلثية إحداثيات الصفيحة المتحركة (`movingPlatenX`)، مفصل الركبة السفلي (`knuckle`)، زوايا الذراعين الثابتين (`rearVLink`, `frontVLink` بطول صارم `armLength = 1.425`)، موضع الـ `crossheadX`، وصلة الدفع (`driveLinkLength = 0.95`)، وتراجع ذراع الأسطوانة الكبيرة (`mainCylRodTipX` بإزاحة `0.22` عند فك القفل)، بالإضافة إلى زاوية وطول الأسطوانة الصغيرة (`secCylAngle`, `secCylLength`) المثبتة في المحور الوسطي `(-3.35, 3.66)`.
2. **`isHydraulicInterlockSafe(ctrl)`**:
   - يمنع أي حركة هيدروليكية إذا كان المحرك متوقفاً (`!ctrl.motorOn`) أو كانت أبواب الأمان مفتوحة (`ctrl.doorsMode === 'OPEN'`) مع إرجاع سبب الإنترلوك بالعربية.
3. **`stepMachineSimulation(prevCtrl, prevSnap, dtRaw)`**:
   - ينفذ آلة حالات التنفيس (**`DegassingPhase`**) بالتسلسل الفعلي الصارم:
     `PRE_CLOSE` → `RETRACT_MAIN_CYL` (تراجع `Vérin Principal` أولاً) → `OPEN_V_TOGGLE` (انثناء الركبة عكسياً وفتح خط الفصل وتنفيس الغازات) → `VENT_HOLD` → `RELOCK_TOGGLE` → `EXTEND_MAIN_CYL` → `IDLE`.
   - يدير أيضاً دورة الأوتوماتيك ونصف الأوتوماتيك (**`AutoCyclePhase`**)، حركة الفوهة، الحقن، التلدين (`CHARGING` مع دوران البريمة وحساس `B5`)، وحدة القذف، وقائمة الملفات النشطة (`activeSolenoids: YVxx`) والمداخل اللحظية (`activeInputs: X00–X16`).

### ز. بناء ومشهد الآلة ثلاثي الأبعاد (`src/three/machineBuilder.ts` & `src/three/machineScene.ts`)
- **`buildBillionMachine`**: يبني الهيكل الكامل مع:
  - نقطة ارتكاز وسطية مفتوحة من جهة المشغل (`+Z`) تعتمد على عمود خلفي وجسر علوي مثبت على عمود الربط العلوي لضمان رؤية كاملة للركبة والأسطوانة الصغيرة.
  - 5 صمامات **CETOP** و 10 ملفات **24V DC (`YV00–YV17`)** بمؤشرات **DIN LED** حية (`solenoidLedMats`) ومحول الضغط `PRS`.
  - الحساسات الميدانية المثبتة فعلياً على الهيكل: `LS1/LS3`, `LS2/LS4`, المسطرتين `AD1`/`AD2` مع منزلقاتهما المتحركة (`ad1WiperGroup`, `ad2WiperGroup`), حساس `B5` خلف غطاء المحرك الهيدروليكي، ومزدوجات `K0–K5` مع توهج حراري (`heaterGlowMats`).
- **`CabinetSceneController` و `MachineSceneController`**:
  - يديران `WebGLRenderer` و `OrbitControls` و `RoomEnvironment` IBL و `ResizeObserver`.
  - يكتشفان تلقائياً بيئات التصيير البرمجي (**`detectSoftwareWebGL`** مثل `SwiftShader`) ويطبقان جدولة تصيير عند الطلب (`On-Demand Rendering`) مع مزامنة **`gl.fenceSync`** في `afterDraw()` لتفادي اختناق المتصفح أو مهلات الالتقاط.
  - يتحكم `MachineSceneController` في تغذية الـ `React` بالقياسات الحية بتردد مخنّق (`<= 6Hz` أو فوراً عند تغير الطور أو التوقف) عبر `onTelemetryUpdate`.

### ح. واجهة المستخدم والـ PWA (`src/App.tsx`, `src/components/`, `src/hooks/`)
- **`App.tsx`**: يدير التبديل بين تبويبي **`ARMOIRE`** و **`MACHINE`**، شريط البحث الفوري عن المكونات والمرابط والأسلاك، ودورة الخزانة الكهربائية.
- **`InspectorPanel.tsx`**: يوفر 4 تبويبات متخصصة للخزانة (`INSPECT`, `IO_MATRIX` لعرض المرابط وتغيير التغذية، `FAULTS` لمحاكاة الأعطال، `PHOTOS` للصور المرجعية).
- **`ControlBar.tsx`**: الشريط السفلي للخزانة (تحكم الدورة، مرشحات الفئات، زوايا الكاميرا، فتح غطاء `VFD-VJ`، ووضع `Drafting`).
- **`MachineView.tsx`**: يدير مشهد الآلة 3D مع شريط سفلي من صفّين (لوحة **PLC** + أزرار الحركة الميكانيكية + زوايا الكاميرا + إخفاء الباب + مقطع البريمة + نافذة دليل `BILLION 5–18`)، بالإضافة إلى درج الفحص الجانبي للمكونات الـ 18 ونقاط التزييت والصيانة والقياسات الحية (`X`, `YV`, `°C`, `Bar`).
- **`PWAControls.tsx` & `usePWAInstall.ts` & `vite.config.ts`**: إدارة حدث `beforeinstallprompt`، مؤشر العمل دون إنترنت، وتسجيل `Service Worker` عبر `registerSW` في `src/main.tsx`.

---

## 3. الاختبارات والتحقق الهندسي (`Verification & Testing`)

تم عزل الثوابت الهندسية وآلات الحالات لتكون قابلة للاختبار خارج بيئة المتصفح:
- **`src/three/routingMath.test.ts`**: يضمن أن جميع الأسلاك الـ 62 في `CABINET_SCHEMA` متعامدة بصرامة (`90°`) وأن الاستيفاء `sampleRouteAt` دقيق عند الأطراف والمنتصف.
- **`src/state/cycleMachine.test.ts`**: يتحقق من سلامة انتقالات `cycleReducer`، تتبع الإشارات، وتطابق أعداد المرابط (120 لـ `MC600AM`، 9 لـ `LRS-350-24`، 20 لـ `KM1/KM2`، 28 لـ `EK112T`، 16 لـ `VFD-VJ`، 8 لـ `DPX3`، 12 لـ `Répartiteur`، 15 لـ `BILLION Machine Bar`).
- **`src/data/machineSchema.test.ts`**: يختبر وجود المجموعات الثلاث والـ 18 تجميعة، ثبات أطوال أذرع `Single V-Toggle` رياضياً عبر كامل الشوط `[0, 1]` دون انفصال، تفعيل إنترلوك `PLC` عند توقف المحرك أو فتح الباب، وأسبقية تراجع `Vérin Principal` قبل انثناء الركبة أثناء `Degassing`.

### قواعد التطوير والتوسعة (`Contribution Rules`)
1. **تعديل الأسلاك أو المرابط**: يبدأ دائماً من `src/data/cabinetSchema.ts` مع الحفاظ على ممر توجيه (`RoutingCorridor`) صحيح والتحقق عبر `routingMath.test.ts`.
2. **تعديل ميكانيكا الآلة**: يتم تحديث المنطق الرياضي في `src/three/machineKinematics.ts` أولاً ثم ربط المجموعات في `src/three/machineBuilder.ts` و `src/three/machineScene.ts` دون تخصيص كائنات `THREE.Vector3` أو `Geometry` داخل حلقة التصيير.
3. **إلزامية الفحص قبل الاعتماد**:
   ```bash
   npx --yes tsx --test src/three/routingMath.test.ts src/state/cycleMachine.test.ts src/data/machineSchema.test.ts
   npm run lint
   npm run build
   ```
