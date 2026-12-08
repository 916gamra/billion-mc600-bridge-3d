import React from 'react';
import {
  BILLION_HYDRAULIC_STAGES,
  BillionCycleStageId,
  HydraulicCentralState,
  HydraulicDemandMode,
} from '../three/assemblies/hydraulicCentralState';

interface IsoHydraulicSchematicProps {
  state: HydraulicCentralState;
  onSelectStage: (
    stage: BillionCycleStageId,
    recommendedDemand: HydraulicDemandMode,
  ) => void;
}

/**
 * Interactive Live ISO 1219 Hydraulic Schematic (`Schéma hydraulique`)
 * Synchronized 1:1 with the deterministic physics state of the BILLION H 485/140
 * Hydraulic Power Pack:
 *   - Thick solid lines (`Trait continu`) for P (pressure) and T (return/suction)
 *   - Dashed lines (`Trait pointillé`) for Pilotage (Limiteur de pression & Clapet anti-retour piloté)
 *   - Authentic ISO symbols: Vane Pump, Limiteur de pression, Clapet anti-retour,
 *     Accumulateur N2 + Bloc de sécurité, Distributeur 4/2 + Commande manuelle,
 *     Clapet anti-retour piloté, and Actuator Cylinder.
 */
export const IsoHydraulicSchematic: React.FC<IsoHydraulicSchematicProps> = ({
  state,
  onSelectStage,
}) => {
  const pumpActive = state.motorRunning;
  const headerHot = state.pumpHeaderPressureBar >= 40;
  const busHot = state.systemPressureBar >= 40;
  const reliefOpen = state.reliefValveDumping || state.reliefValveLift01 > 0.25;
  const checkOpen = state.checkValveOpen;
  const spoolShifted = Math.abs(state.distributorSpoolPos) > 0.25;
  const pilotUnlockActive = state.machineCycleStage === 'STAGE_5_UNLOCK_OPEN';

  const pHeaderColor = !pumpActive
    ? '#475569'
    : state.reliefValveDumping
      ? '#ef4444'
      : state.unloadingValveOpen
        ? '#38bdf8'
        : headerHot
          ? '#f97316'
          : '#38bdf8';

  const pBusColor = busHot ? '#ef4444' : '#475569';
  const tReturnColor = pumpActive || state.accumSafetyPurged ? '#22d3ee' : '#475569';
  const pilotColor = reliefOpen || pilotUnlockActive ? '#fbbf24' : '#94a3b8';

  // Accumulator N2 vs Oil split inside the oval symbol
  const oilRatio = state.accumSafetyPurged
    ? 0.08
    : Math.max(0.1, Math.min(0.82, (100 - state.accumGasVolumePct) / 100));
  const oilTopY = 176 - oilRatio * 48;

  const activeStageSpec =
    BILLION_HYDRAULIC_STAGES.find((s) => s.id === state.machineCycleStage) ??
    null;

  return (
    <div className="space-y-3" data-testid="iso-hydraulic-schematic">
      {/* Golden Rule Engineering Callout */}
      <div className="rounded-2xl bg-sky-500/10 border border-sky-500/25 text-sky-950 dark:bg-sky-500/[0.09] dark:border-sky-400/25 px-3 py-2 text-[11px] leading-relaxed dark:text-sky-100">
        <span className="font-bold text-sky-700 dark:text-sky-300">القاعدة الذهبية: </span>
        المضخة تصنع <span className="font-mono font-bold text-cyan-800 dark:text-cyan-200">التدفق (Débit)</span> فقط —{' '}
        <span className="font-mono font-bold text-amber-700 dark:text-amber-300">الضغط (Pression)</span> ينشأ من مقاومة
        القالب أو صمام الأمان <span className="font-mono">Limiteur</span>!
      </div>

      {/* Live ISO 1219 SVG Blueprint */}
      <div className="rounded-2xl bg-[#070c14] border border-white/[0.1] p-2 overflow-hidden">
        <div className="flex items-center justify-between px-1 pb-1.5 text-[10px] font-mono text-slate-400" dir="ltr">
          <span>ISO 1219-1 LIVE CIRCUIT</span>
          <span className={reliefOpen ? 'text-rose-400 font-bold' : 'text-emerald-300'}>
            P0:{state.pumpHeaderPressureBar}B · P:{state.systemPressureBar}B · LIM:{state.reliefSetpointBar}B
          </span>
        </div>

        <svg
          viewBox="0 0 360 285"
          className="w-full h-auto block select-none"
          role="img"
          aria-label="المخطط الهيدروليكي القياسي ISO 1219 للدارة الحية"
        >
          {/* Blueprint Subtle Grid */}
          <defs>
            <pattern id="isoGrid" width="20" height="20" patternUnits="userSpaceOnUse">
              <path
                d="M 20 0 L 0 0 0 20"
                fill="none"
                stroke="#1e293b"
                strokeWidth="0.5"
                strokeOpacity="0.55"
              />
            </pattern>
          </defs>
          <rect x="0" y="0" width="360" height="285" fill="#09101b" rx="8" />
          <rect x="0" y="0" width="360" height="285" fill="url(#isoGrid)" rx="8" />

          {/* === 1. RESERVOIR / TANK SYMBOLS (T) === */}
          {[80, 172, 260].map((tx) => (
            <g key={tx} transform={`translate(${tx}, 266)`}>
              <path
                d="M -14 -8 L -14 2 L 14 2 L 14 -8"
                fill="none"
                stroke={tReturnColor}
                strokeWidth="2"
              />
              <text
                x="0"
                y="13"
                textAnchor="middle"
                fill="#94a3b8"
                fontSize="8.5"
                fontFamily="monospace"
              >
                T
              </text>
            </g>
          ))}

          {/* === 2. SUCTION LINE + SFERALOCK VALVE + VANE PUMP === */}
          <line
            x1="80"
            y1="266"
            x2="80"
            y2="232"
            stroke={state.suctionValveSwitchTripped ? '#ef4444' : '#38bdf8'}
            strokeWidth="2.8"
          />
          {/* SFERALOCK Shut-off Bowtie Symbol */}
          <polygon
            points="73,242 87,242 80,250"
            fill={state.suctionValveSwitchTripped ? '#ef4444' : '#22c55e'}
          />
          <polygon
            points="73,258 87,258 80,250"
            fill={state.suctionValveSwitchTripped ? '#ef4444' : '#22c55e'}
          />
          <text x="92" y="254" fill="#94a3b8" fontSize="7.5" fontFamily="monospace">
            FC {state.suctionValveSwitchTripped ? 'STOP' : 'OK'}
          </text>

          {/* Vane Pump ISO Circle + Solid Outward Triangle + Motor M */}
          <circle
            cx="80"
            cy="214"
            r="17"
            fill="#0f172a"
            stroke={pumpActive ? '#38bdf8' : '#64748b'}
            strokeWidth="2.2"
          />
          <polygon
            points="80,198 73,210 87,210"
            fill={pumpActive ? '#38bdf8' : '#64748b'}
          />
          {/* Electric Motor M Drive Shaft */}
          <line x1="46" y1="211" x2="63" y2="211" stroke="#cbd5e1" strokeWidth="1.6" />
          <line x1="46" y1="217" x2="63" y2="217" stroke="#cbd5e1" strokeWidth="1.6" />
          <circle cx="33" cy="214" r="13" fill="#0f172a" stroke={pumpActive ? '#22c55e' : '#ef4444'} strokeWidth="1.8" />
          <text x="33" y="218" textAnchor="middle" fill="#f8fafc" fontSize="11" fontWeight="bold" fontFamily="monospace">
            M
          </text>
          <text x="33" y="236" textAnchor="middle" fill="#94a3b8" fontSize="7.5" fontFamily="monospace">
            PV2R1
          </text>

          {/* === 3. PUMP HEADER P0 -> CHECK VALVE -> P BUS === */}
          <line x1="80" y1="197" x2="80" y2="122" stroke={pHeaderColor} strokeWidth="3.2" />
          {/* Header Tee node */}
          <circle cx="80" cy="166" r="3.2" fill={pHeaderColor} />

          {/* === 4. LIMITEUR DE PRESSION (LEFT SIDE) WITH DASHED PILOT LINE === */}
          {/* Pressure Branch into Relief Valve */}
          <line x1="80" y1="166" x2="126" y2="166" stroke={pHeaderColor} strokeWidth="2.5" />
          {/* Relief Valve ISO Square */}
          <rect
            x="126"
            y="150"
            width="32"
            height="32"
            rx="2"
            fill={reliefOpen ? '#450a0a' : '#0f172a'}
            stroke={reliefOpen ? '#f59e0b' : '#cbd5e1'}
            strokeWidth="2"
          />
          {/* Internal Arrow: angled off-center when closed, aligned vertically when dumping! */}
          <line
            x1={reliefOpen ? '142' : '134'}
            y1="154"
            x2={reliefOpen ? '142' : '150'}
            y2="178"
            stroke={reliefOpen ? '#fbbf24' : '#e2e8f0'}
            strokeWidth="2"
          />
          <polygon
            points={reliefOpen ? '142,180 138,172 146,172' : '151,180 144,175 151,171'}
            fill={reliefOpen ? '#fbbf24' : '#e2e8f0'}
          />
          {/* Adjustable Spring (Zigzag + diagonal arrow) on RIGHT of square */}
          <polyline
            points="158,166 162,160 166,172 170,160 174,172 178,166"
            fill="none"
            stroke="#cbd5e1"
            strokeWidth="1.6"
          />
          <line x1="160" y1="176" x2="176" y2="156" stroke="#f59e0b" strokeWidth="1.3" />
          {/* Dashed Pilot Line (`Trait pointillé`) from P0 into left side of Relief Valve */}
          <polyline
            points="98,166 98,144 126,144 126,158"
            fill="none"
            stroke={pilotColor}
            strokeWidth="1.5"
            strokeDasharray="4 3"
          />
          {/* Relief Dump Line -> Tank T (x=172) */}
          <polyline
            points="142,182 142,226 172,226 172,266"
            fill="none"
            stroke={reliefOpen ? '#f59e0b' : tReturnColor}
            strokeWidth={reliefOpen ? '2.8' : '2'}
          />
          <text x="142" y="143" textAnchor="middle" fill={reliefOpen ? '#fbbf24' : '#94a3b8'} fontSize="7.5" fontFamily="monospace">
            LIM {state.reliefSetpointBar}B
          </text>

          {/* === 5. INLINE CLAPET ANTI-RETOUR (BALL + V-SEAT) === */}
          <circle cx="80" cy="112" r="10" fill="#0f172a" stroke={checkOpen ? '#22c55e' : '#f59e0b'} strokeWidth="1.8" />
          <polyline points="73,115 80,107 87,115" fill="none" stroke="#e2e8f0" strokeWidth="1.8" />
          <circle
            cx="80"
            cy={checkOpen ? '106' : '113'}
            r="3.8"
            fill={checkOpen ? '#22c55e' : '#f59e0b'}
          />
          <text x="95" y="114" fill={checkOpen ? '#34d399' : '#fbbf24'} fontSize="7.5" fontFamily="monospace">
            Clapet {checkOpen ? 'OPEN' : 'LOCK'}
          </text>

          {/* === 6. MAIN P BUS -> TEE -> ACCUMULATEUR N2 & DISTRIBUTEUR === */}
          <polyline
            points="80,102 80,82 214,82"
            fill="none"
            stroke={pBusColor}
            strokeWidth="3.2"
          />
          <circle cx="214" cy="82" r="3.4" fill={pBusColor} />

          {/* Branch RIGHT to Accumulateur Hydropneumatique N2 + Bloc de sécurité */}
          <polyline
            points="214,82 308,82 308,120"
            fill="none"
            stroke={state.accumIsolated ? '#64748b' : pBusColor}
            strokeWidth="2.6"
          />
          {/* Vanne d'isolement symbol */}
          <rect
            x="298"
            y="95"
            width="20"
            height="14"
            rx="2"
            fill="#0f172a"
            stroke={state.accumIsolated ? '#f59e0b' : '#38bdf8'}
            strokeWidth="1.5"
          />
          <line
            x1={state.accumIsolated ? '301' : '308'}
            y1={state.accumIsolated ? '102' : '97'}
            x2={state.accumIsolated ? '315' : '308'}
            y2={state.accumIsolated ? '102' : '107'}
            stroke={state.accumIsolated ? '#f59e0b' : '#22c55e'}
            strokeWidth="2"
          />
          {/* Accumulator Upright Oval Symbol (N2 top / Oil bottom split by curved bladder line) */}
          <clipPath id="accumClip">
            <rect x="290" y="122" width="36" height="58" rx="18" />
          </clipPath>
          <rect
            x="290"
            y="122"
            width="36"
            height="58"
            rx="18"
            fill="#1e3a8a"
            stroke="#60a5fa"
            strokeWidth="2.2"
          />
          <rect
            x="290"
            y={oilTopY}
            width="36"
            height={180 - oilTopY}
            fill={state.accumPressureBar > 30 ? '#ef4444' : '#38bdf8'}
            opacity="0.82"
            clipPath="url(#accumClip)"
          />
          <path
            d={`M 290 ${oilTopY} Q 308 ${oilTopY - 8} 326 ${oilTopY}`}
            fill="none"
            stroke="#f8fafc"
            strokeWidth="1.8"
          />
          <text x="308" y="139" textAnchor="middle" fill="#e0f2fe" fontSize="9.5" fontWeight="bold" fontFamily="monospace">
            N2
          </text>
          <text x="308" y="193" textAnchor="middle" fill="#93c5fd" fontSize="8" fontFamily="monospace">
            {state.accumPressureBar} Bar
          </text>
          {/* Purge line from safety block to T */}
          <polyline
            points="308,180 308,218 260,218 260,266"
            fill="none"
            stroke={state.accumSafetyPurged ? '#f59e0b' : '#334155'}
            strokeWidth={state.accumSafetyPurged ? '2.4' : '1.4'}
            strokeDasharray={state.accumSafetyPurged ? undefined : '3 3'}
          />
          <text x="308" y="206" textAnchor="middle" fill={state.accumSafetyPurged ? '#fbbf24' : '#64748b'} fontSize="7.5" fontFamily="monospace">
            {state.accumSafetyPurged ? 'PURGE!' : 'Purge'}
          </text>

          {/* === 7. DISTRIBUTEUR 4/2 + SOLENOID + MANUAL OVERRIDE + SPRING === */}
          <g transform="translate(182, 42)">
            {/* Left box (energized P->A, B->T) */}
            <rect
              x="0"
              y="0"
              width="32"
              height="26"
              fill={spoolShifted ? '#1e3a8a' : '#0f172a'}
              stroke={spoolShifted ? '#38bdf8' : '#94a3b8'}
              strokeWidth="1.8"
            />
            <line x1="8" y1="24" x2="8" y2="3" stroke="#e2e8f0" strokeWidth="1.6" />
            <line x1="24" y1="3" x2="24" y2="24" stroke="#38bdf8" strokeWidth="1.6" />

            {/* Right box (resting crossed P->B, A->T) */}
            <rect
              x="32"
              y="0"
              width="32"
              height="26"
              fill={!spoolShifted ? '#1e293b' : '#0f172a'}
              stroke={!spoolShifted ? '#60a5fa' : '#64748b'}
              strokeWidth="1.8"
            />
            <line x1="40" y1="24" x2="56" y2="3" stroke="#94a3b8" strokeWidth="1.5" />
            <line x1="56" y1="24" x2="40" y2="3" stroke="#94a3b8" strokeWidth="1.5" />

            {/* Solenoid Box (Left) + Manual Override Pin */}
            <rect
              x="-18"
              y="5"
              width="18"
              height="16"
              fill={state.distributorCoilFault ? '#7f1d1d' : spoolShifted ? '#166534' : '#0f172a'}
              stroke={state.distributorCoilFault ? '#ef4444' : '#cbd5e1'}
              strokeWidth="1.5"
            />
            <line x1="-15" y1="19" x2="-3" y2="7" stroke="#f8fafc" strokeWidth="1.3" />
            {/* Manual override button symbol */}
            <line
              x1="-28"
              y1="13"
              x2="-18"
              y2="13"
              stroke={state.manualOverrideActive ? '#fbbf24' : '#94a3b8'}
              strokeWidth="2"
            />
            <line
              x1="-28"
              y1="7"
              x2="-28"
              y2="19"
              stroke={state.manualOverrideActive ? '#fbbf24' : '#94a3b8'}
              strokeWidth="2"
            />

            {/* Return Spring (Right) */}
            <polyline
              points="64,13 68,8 72,18 76,8 80,18 84,13"
              fill="none"
              stroke="#cbd5e1"
              strokeWidth="1.5"
            />
          </g>
          {/* Distributor P & T drops */}
          <line x1="214" y1="68" x2="214" y2="82" stroke={pBusColor} strokeWidth="2.8" />
          <polyline
            points="234,68 234,114 260,114 260,266"
            fill="none"
            stroke={tReturnColor}
            strokeWidth="2.2"
          />

          {/* === 8. CLAPET ANTI-RETOUR PILOTÉ + VÉRIN (ACTUATOR CYLINDER) === */}
          {/* Port A Line -> Pilot-Operated Check Valve -> Cylinder Cap */}
          <line x1="198" y1="42" x2="198" y2="20" stroke={spoolShifted ? '#ef4444' : '#64748b'} strokeWidth="2.4" />
          <line x1="198" y1="20" x2="232" y2="20" stroke={spoolShifted || state.pilotCheckLocked ? '#ef4444' : '#64748b'} strokeWidth="2.4" />

          {/* Pilot Check Valve Circle on A line */}
          <circle
            cx="198"
            cy="30"
            r="6.5"
            fill="#0f172a"
            stroke={state.pilotCheckLocked ? '#f59e0b' : pilotUnlockActive ? '#22c55e' : '#94a3b8'}
            strokeWidth="1.6"
          />
          <circle
            cx="198"
            cy="30"
            r="2.4"
            fill={state.pilotCheckLocked ? '#f59e0b' : '#22c55e'}
          />

          {/* Dashed Pilot Unlock Line (`Trait pointillé`) from Port B to Pilot Check Valve! */}
          <polyline
            points="234,30 205,30"
            fill="none"
            stroke={pilotUnlockActive ? '#fbbf24' : '#94a3b8'}
            strokeWidth="1.5"
            strokeDasharray="3 2.5"
          />

          {/* Port B Line -> Cylinder Rod End */}
          <polyline
            points="234,42 234,32 292,32 292,26"
            fill="none"
            stroke={pilotUnlockActive ? '#f97316' : '#38bdf8'}
            strokeWidth="2.2"
          />

          {/* Double-Acting Hydraulic Cylinder ISO Symbol */}
          <rect x="232" y="9" width="68" height="19" fill="#0f172a" stroke="#e2e8f0" strokeWidth="1.8" />
          <rect
            x={240 + state.testCylinderStroke * 38}
            y="10"
            width="6"
            height="17"
            fill="#38bdf8"
          />
          <line
            x1={246 + state.testCylinderStroke * 38}
            y1="18.5"
            x2={316 + state.testCylinderStroke * 22}
            y2="18.5"
            stroke="#e2e8f0"
            strokeWidth="3.2"
          />
          <text x="150" y="21" textAnchor="end" fill="#cbd5e1" fontSize="8" fontFamily="monospace">
            {state.pilotCheckLocked
              ? '140T LOCK (Clapet piloté)'
              : pilotUnlockActive
                ? 'PILOT UNLOCK!'
                : 'Vérin A/B'}
          </text>
        </svg>

        {/* ISO 1219 Line Convention Legend */}
        <div className="mt-2 pt-2 border-t border-white/[0.08] grid grid-cols-3 gap-1.5 text-[10px]">
          <div className="flex items-center gap-1.5 text-slate-300">
            <span className="w-5 h-0.5 bg-red-500 inline-block shrink-0" />
            <span>ضغط P (متصل)</span>
          </div>
          <div className="flex items-center gap-1.5 text-slate-300">
            <span className="w-5 h-0.5 bg-cyan-400 inline-block shrink-0" />
            <span>سحب/رجوع T</span>
          </div>
          <div className="flex items-center gap-1.5 text-amber-200">
            <span className="w-5 border-t-2 border-dashed border-amber-400 inline-block shrink-0" />
            <span>Pilotage (متقطع)</span>
          </div>
        </div>
      </div>

      {/* 5-Stage BILLION Machine Cycle Interactive Stepper */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-[11px] font-bold text-slate-800 dark:text-slate-200">
          <span>تسلسل الدورة الهيدروليكية (5 مراحل BILLION)</span>
          {state.machineCycleStage !== 'IDLE' && (
            <button
              type="button"
              onClick={() => onSelectStage('IDLE', 'IDLE')}
              className="text-[10px] text-sky-700 dark:text-sky-300 hover:underline cursor-pointer"
            >
              إرجاع للاستعداد
            </button>
          )}
        </div>

        <div className="space-y-1">
          {BILLION_HYDRAULIC_STAGES.map((stage) => {
            const active = state.machineCycleStage === stage.id;
            return (
              <button
                key={stage.id}
                type="button"
                data-testid={`iso-stage-${stage.stageNum}`}
                aria-pressed={active}
                onClick={() => onSelectStage(stage.id, stage.recommendedDemand)}
                className={`w-full text-right rounded-2xl border px-3 py-2 transition-colors cursor-pointer ${
                  active
                    ? 'bg-blue-500/14 border-blue-500/50 text-blue-950 dark:bg-blue-500/20 dark:border-blue-400/60 dark:text-white'
                    : 'bg-slate-900/[0.04] border-slate-900/[0.08] text-slate-800 hover:bg-slate-900/[0.07] dark:bg-black/25 dark:border-white/[0.07] dark:text-slate-200 dark:hover:bg-white/[0.06]'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="font-bold">
                    {stage.stageNum}. {stage.titleAr}
                  </span>
                  <span className="font-mono text-[10px] text-sky-700 dark:text-sky-300 shrink-0" dir="ltr">
                    {stage.valves}
                  </span>
                </div>
                {active && (
                  <div className="mt-1.5 space-y-1 text-[10.5px] leading-relaxed">
                    <div className="text-amber-800 dark:text-amber-200 font-medium">{stage.flowPathAr}</div>
                    <div className="text-slate-700 dark:text-slate-300">{stage.engineeringNoteAr}</div>
                  </div>
                )}
              </button>
            );
          })}
        </div>

        {!activeStageSpec && (
          <p className="text-[10.5px] text-slate-500 dark:text-slate-400 leading-relaxed px-1">
            اختر أي مرحلة أعلاه لمشاهدة مسار الزيت الحقيقي وإشارات الـ Pilotage المتقطعة وعمل قارورة
            الآزوت N2 وClapet anti-retour piloté مباشرة على الشيمه ISO وعلى المجسم ثلاثي الأبعاد.
          </p>
        )}
      </div>
    </div>
  );
};
