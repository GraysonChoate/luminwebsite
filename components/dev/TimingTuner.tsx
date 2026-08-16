"use client";

import { useCallback, useEffect, useState } from "react";
import {
  STOPS, EXIT_CLIP, legSecondsRange, legTargetSeconds, legRate,
} from "@/lib/heroFilm";
import {
  TIMING_DEFAULTS, isOverridden, isTuning,
  resetTiming, setLegSeconds, setTiming, subscribeTiming, timing,
  allLegSecondsOverrides, type Timing,
} from "@/lib/timing";

/**
 * TIMING TUNER — append `?tune` to the URL to reveal (e.g. `/?tune`).
 *
 * Dials the whole sequence live while watching it, which is the only way to
 * judge pacing. Renders NOTHING without the flag, so production is untouched
 * whether or not this file ships.
 *
 * ── WHAT IS ADJUSTABLE AND WHEN IT TAKES EFFECT ──────────────────────────
 * Everything here writes to `lib/timing.ts`, which every consumer reads at the
 * point of use rather than at module load. So:
 *
 *   · LEG TRAVEL applies to the next leg you scroll — no reload.
 *   · ARRIVAL and GESTURE values apply immediately.
 *   · OPENING values need a reload, because the loader runs once per load and
 *     has already read them by the time you can see the panel.
 *
 * Values persist in localStorage so a reload keeps your work. They are a DEV
 * instrument, not configuration: when a number is right, press "Copy config"
 * and paste it back into the source. A visitor who never opens this gets the
 * shipped defaults exactly.
 */

type Leg = { file: string; frames: number; label: string };

/** every transition the player can run, in journey order */
const LEGS: Leg[] = [
  ...STOPS.map((s, i) => ({
    file: s.inbound,
    frames: s.inboundFrames,
    label: `${i === 0 ? "orb" : STOPS[i - 1].id} → ${s.id}`,
  })),
  {
    file: EXIT_CLIP.file,
    frames: EXIT_CLIP.frames,
    label: `${STOPS[STOPS.length - 1].id} → ecosystem`,
  },
];

type Scalar = { key: keyof Timing; label: string; hint: string; step: number; unit: string };

/**
 * THE PANEL IS LAID OUT IN THE ORDER A VISITOR MEETS IT.
 *
 * Reading top to bottom is reading one full beat of the journey: the opening
 * plays and clears, the film waits to be asked, it travels a leg, it arrives
 * and settles — and then it is waiting to be asked again, which is where step 2
 * picks back up. Grouping by which module a value happens to live in (which is
 * what this was) tells you nothing about pacing.
 */
const OPENING: Scalar[] = [
  { key: "loaderLiftAt", label: "Emerge clip plays", hint: "orb-emerge.mp4 runs this long before handing over", step: 0.1, unit: "s" },
  { key: "loaderFadeMs", label: "Loader dissolves out", hint: "then it fades away, revealing the orb idle already looping beneath", step: 25, unit: "ms" },
];
const GESTURE: Scalar[] = [
  { key: "quietMs", label: "Quiet before re-arm", hint: "input must stop this long before a new scroll counts", step: 20, unit: "ms" },
  { key: "sustainMs", label: "…or unbroken input for", hint: "escape hatch for someone who never pauses", step: 100, unit: "ms" },
  { key: "minPush", label: "Push that counts", hint: "once armed, this much scroll steps one scene", step: 5, unit: "px" },
];

const ECOSYSTEM: Scalar[] = [
  { key: "ecoDescentS", label: "Orb falls for", hint: "the descent — the orb dropping to the floor", step: 0.25, unit: "s" },
  { key: "ecoActivationS", label: "Hub powers up over", hint: "the gated activation, straight after the fall; unskippable by design", step: 0.25, unit: "s" },
  { key: "ecoDescentTrimEnd", label: "Trim orb-settle", hint: "frames dropped where the landed orb sits still — raise to kill the pause, lower to keep the settle", step: 1, unit: "fr" },
  { key: "ecoActivationTrimStart", label: "Trim hub-static", hint: "frames dropped where the hub sits still before powering up", step: 1, unit: "fr" },
  { key: "ecoHoldMs", label: "Then holds", hint: "after the hub finishes: a still beat before the page is handed back, so the ending does not snap", step: 50, unit: "ms" },
  { key: "ecoCueDelayMs", label: "Nodes light after", hint: "after that hold: the delay before the clickable product nodes fade in and scroll is returned", step: 50, unit: "ms" },
];
const ARRIVAL: Scalar[] = [
  { key: "arrivalFadeMs", label: "Idle ramps in", hint: "the transition settling into the stop's loop", step: 10, unit: "ms" },
  { key: "settleMs", label: "Then brief appears", hint: "the product card, after the picture has come to rest", step: 20, unit: "ms" },
];
const VOID: Scalar[] = [
  { key: "voidScrubPxPerSec", label: "Scrub speed", hint: "how fast the void can move, px of scroll per second — the whole ecosystem→contact flythrough is scroll-paced so you read the copy; this is its ceiling", step: 25, unit: "px/s" },
];
const POSTSUBMIT: Scalar[] = [
  { key: "postSubmitRate", label: "Sequence speed", hint: "multiplies the whole launch→orbit film's tempo; 1 = authored, 2 = twice as fast", step: 0.1, unit: "×" },
];

export default function TimingTuner() {
  // Read the flag in an effect, never during render: the server has no URL and
  // deciding this at render time would be a hydration mismatch.
  const [on, setOn] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [, force] = useState(0);
  const [film, setFilm] = useState<{ stop: number; resting: boolean }>({ stop: -1, resting: false });
  const [copied, setCopied] = useState(false);

  useEffect(() => setOn(isTuning()), []);
  useEffect(() => subscribeTiming(() => force((n) => n + 1)), []);
  useEffect(() => {
    const h = (e: Event) => setFilm((e as CustomEvent).detail);
    window.addEventListener("lumin:filmstate", h);
    return () => window.removeEventListener("lumin:filmstate", h);
  }, []);

  const t = on ? timing() : TIMING_DEFAULTS;
  // Read straight through on every render rather than memoising. The store is
  // the source of truth and a re-render is exactly when it may have changed;
  // any dependency list here is a way to show a stale marker.
  const legOverrides = on ? allLegSecondsOverrides() : {};

  /** Park the film on a stop without scrolling there — the hash path already
   *  does exactly this, and Hero is listening for it. */
  const jump = useCallback((id: string | null) => {
    if (id === null) { window.location.href = window.location.pathname + "?tune"; return; }
    window.history.replaceState(null, "", `${window.location.pathname}?tune#product-${id}`);
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  }, []);

  const copy = useCallback(() => {
    const cur = timing();
    const ov = allLegSecondsOverrides();
    const scalars = (Object.keys(TIMING_DEFAULTS) as (keyof Timing)[])
      .map((k) => `  ${k}: ${cur[k]},${cur[k] !== TIMING_DEFAULTS[k] ? `   // was ${TIMING_DEFAULTS[k]}` : ""}`)
      .join("\n");
    /* EMIT THE EFFECTIVE VALUE FOR EVERY LEG, NOT JUST THE CHANGED ONES.
       This used to print only the localStorage overrides, so once a dialled-in
       set was baked into LEG_SECONDS the button reported "no leg overrides" —
       which reads as "every leg is at authored speed" and is the exact opposite
       of the truth. Pasting that back would have silently reverted the table.
       Printing the whole table means the output is always a complete,
       paste-over-the-top replacement. */
    const legs = LEGS.map((leg) => {
      const secs = legTargetSeconds(leg.file, leg.frames);
      const rate = legRate(leg.file, leg.frames);
      const changed = Object.prototype.hasOwnProperty.call(ov, leg.file);
      return `  ${JSON.stringify(leg.file)}: ${secs.toFixed(2)},` +
        `${" ".repeat(Math.max(1, 52 - leg.file.length))}// ${rate.toFixed(2)}x${changed ? "  <- changed this session" : ""}`;
    }).join("\n");
    const out =
      `// lib/timing.ts — TIMING_DEFAULTS\n${scalars}\n\n` +
      `// lib/heroFilm.ts — LEG_SECONDS, wall-clock length per leg\n${legs}`;
    navigator.clipboard?.writeText(out).catch(() => {});
    console.log(out);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1300);
  }, []);

  if (!on || hidden) return null;

  /**
   * A FOCUSED NUMBER INPUT SPINS ON SCROLL, AND THIS PANEL IS SCROLLED.
   *
   * Chrome applies the wheel to whichever number field has focus, so dialling a
   * value and then scrolling down to the next section silently changes the one
   * you just set — in a tool whose entire job is holding numbers you trust.
   * Blurring on wheel removes the target. (`stopPropagation` on the container
   * does not help: this is the input's own default behaviour, not a bubbled
   * listener, and it is why the panel is otherwise safe to scroll over.)
   */
  const noSpin = (e: React.WheelEvent<HTMLInputElement>) => e.currentTarget.blur();

  const num = (v: number, onSet: (n: number) => void, step: number, min = 0) => (
    <input
      type="number" value={v} step={step} min={min} onWheel={noSpin}
      onChange={(e) => { const n = parseFloat(e.target.value); if (!isNaN(n)) onSet(n); }}
    />
  );

  const stopName = film.stop >= 0 ? STOPS[film.stop].id : "orb";

  return (
    <div
      id="lumin-tuner"
      /* The stepper blocks wheel on window and reads Arrow/Space/PageUp-Down as
         gestures. Without stopping both here, scrolling over the panel steps the
         film and typing "2" into a number field jumps a scene. */
      onWheel={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
      onTouchMove={(e) => e.stopPropagation()}
    >
      <style>{`
        #lumin-tuner{position:fixed;top:64px;right:12px;z-index:99999;width:296px;max-height:calc(100vh - 96px);
          overflow-y:auto;background:rgba(12,14,22,.94);color:#e9ecf5;
          font:12px/1.45 ui-monospace,SFMono-Regular,Menlo,monospace;padding:12px 12px 14px;
          border:1px solid rgba(82,112,255,.28);border-radius:10px;
          box-shadow:0 12px 40px rgba(0,0,0,.6);backdrop-filter:blur(10px);}
        #lumin-tuner h4{margin:0 0 8px;font-size:11px;letter-spacing:.1em;text-transform:uppercase;
          color:#5270FF;display:flex;justify-content:space-between;align-items:center;}
        #lumin-tuner .grp{margin:13px 0 3px;font-size:10px;letter-spacing:.1em;text-transform:uppercase;color:#7d859c;}
        #lumin-tuner .grp b{color:#c9d2ea;font-weight:700;}
        #lumin-tuner .grp em{font-style:normal;color:#6b7288;text-transform:none;letter-spacing:0;font-size:10px;}
        #lumin-tuner .grp.nav{margin-top:4px;}
        #lumin-tuner .seqhead{margin:14px 0 2px;padding-top:11px;border-top:1px solid #232840;
          font-size:10px;letter-spacing:.1em;text-transform:uppercase;color:#5270FF;}
        #lumin-tuner .note{margin:0 0 6px;font-size:10.5px;line-height:1.4;color:#6b7288;}
        #lumin-tuner .n{display:inline-block;width:15px;font-style:normal;color:#4d5470;font-size:10px;}
        #lumin-tuner label{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:3px 0;}
        #lumin-tuner label>span{flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:#c3c9da;}
        #lumin-tuner input[type=number]{width:64px;background:#080a10;color:#e9ecf5;border:1px solid #2a3049;
          border-radius:5px;padding:3px 5px;font:inherit;text-align:right;}
        #lumin-tuner input[type=number]:focus{outline:none;border-color:#5270FF;}
        #lumin-tuner input.ovr{border-color:#5270FF;color:#a9baff;}
        #lumin-tuner .u{color:#6b7288;width:52px;font-size:9.5px;text-align:right;}
        #lumin-tuner .jump{display:flex;flex-wrap:wrap;gap:3px;}
        #lumin-tuner .jump button{background:#141827;color:#c3c9da;border:1px solid #2a3049;border-radius:4px;
          padding:3px 6px;font:inherit;font-size:10px;cursor:pointer;}
        #lumin-tuner .jump button:hover{border-color:#5270FF;color:#fff;}
        #lumin-tuner .jump button.at{background:#5270FF;color:#0a0c14;border-color:#5270FF;font-weight:700;}
        #lumin-tuner .rd{margin-top:10px;padding-top:9px;border-top:1px solid #232840;color:#9aa2bb;font-size:11px;}
        #lumin-tuner .row{display:flex;gap:6px;margin-top:9px;}
        #lumin-tuner button.act{flex:1;background:#5270FF;color:#0a0c14;border:0;border-radius:6px;padding:6px;
          font:inherit;font-weight:700;cursor:pointer;}
        #lumin-tuner button.ghost{background:transparent;color:#9aa2bb;border:1px solid #2a3049;}
        #lumin-tuner .x{cursor:pointer;color:#7d859c;font-weight:400;font-size:11px;}
      `}</style>

      <h4>
        Timing tuner
        <span className="x" onClick={() => setHidden(true)}>hide ✕</span>
      </h4>

      {/* Navigation, not part of the chronology — kept above the rule so it
          does not read as step zero of the sequence. */}
      <div className="grp nav">Go to a stop</div>
      <div className="jump">
        <button className={film.stop < 0 ? "at" : ""} onClick={() => jump(null)}>orb</button>
        {STOPS.map((s, i) => (
          <button key={s.id} className={film.stop === i ? "at" : ""} onClick={() => jump(s.id)}>
            {s.id}
          </button>
        ))}
      </div>

      <div className="seqhead">The sequence, in order</div>

      <div className="grp"><b>1 · Opening</b> <em>needs reload</em></div>
      <div className="note">Plays once, on load. A deep link skips it entirely.</div>
      {OPENING.map((s) => (
        <label key={s.key} title={s.hint}>
          <span>{s.label}</span>
          {num(t[s.key], (n) => setTiming({ [s.key]: n } as Partial<Timing>), s.step)}
          <b className="u">{s.unit}</b>
        </label>
      ))}
      <div className="note">
        Loader is fully clear at {(t.loaderLiftAt + t.loaderFadeMs / 1000).toFixed(2)}s.
      </div>

      <div className="grp"><b>2 · Waiting to be asked</b></div>
      <div className="note">
        The film rests on an idle loop and will not move until a real gesture
        arrives. One gesture = one scene, however hard you scroll.
      </div>
      {GESTURE.map((s) => (
        <label key={s.key} title={s.hint}>
          <span>{s.label}</span>
          {num(t[s.key], (n) => setTiming({ [s.key]: n } as Partial<Timing>), s.step)}
          <b className="u">{s.unit}</b>
        </label>
      ))}

      <div className="grp"><b>3 · Travelling</b> <em>seconds · blank = default</em></div>
      <div className="note">
        How long each transition takes. Every frame still plays and it still
        ends on the same picture — shorter just means faster, so the cut into
        the next stop is never at risk. Grey shows the speed once it differs
        from the authored 24fps.
      </div>
      {LEGS.map((leg, i) => {
        const { min, max, natural } = legSecondsRange(leg.file, leg.frames);
        const cur = legTargetSeconds(leg.file, leg.frames);
        const rate = legRate(leg.file, leg.frames);
        const isOvr = Object.prototype.hasOwnProperty.call(legOverrides, leg.file);
        return (
          <label
            key={leg.file}
            title={
              `${leg.file}\n` +
              `authored length ${natural.toFixed(2)}s at 24fps\n` +
              `range ${min.toFixed(2)}–${max.toFixed(2)}s (4x fast – 4x slow)\n` +
              `every frame still plays; only the speed changes`
            }
          >
            <span><i className="n">{i + 1}</i>{leg.label}</span>
            <input
              className={isOvr ? "ovr" : ""}
              type="number" step={0.05} min={min} max={max} onWheel={noSpin}
              value={cur.toFixed(2)}
              onChange={(e) => {
                if (e.target.value === "") { setLegSeconds(leg.file, undefined); return; }
                const s = parseFloat(e.target.value);
                if (isNaN(s) || s <= 0) return;
                setLegSeconds(leg.file, Math.max(min, Math.min(max, s)));
              }}
            />
            <b className="u">{rate === 1 ? `${natural.toFixed(1)}s` : `${rate.toFixed(2)}×`}</b>
          </label>
        );
      })}

      <div className="grp"><b>4 · Arriving</b></div>
      <div className="note">
        Then it is back at step 2, waiting for the next gesture.
      </div>
      {ARRIVAL.map((s) => (
        <label key={s.key} title={s.hint}>
          <span>{s.label}</span>
          {num(t[s.key], (n) => setTiming({ [s.key]: n } as Partial<Timing>), s.step)}
          <b className="u">{s.unit}</b>
        </label>
      ))}

      {(() => {
        // The film clip that carries market → the orb (LEG_SECONDS, not the
        // timing store), surfaced here as the first beat of the ending run.
        const exitFile = EXIT_CLIP.file;
        const exitSecs = legTargetSeconds(exitFile, EXIT_CLIP.frames);
        const total = exitSecs + t.ecoDescentS + t.ecoActivationS + (t.ecoHoldMs + t.ecoCueDelayMs) / 1000;
        return (
          <>
            <div className="grp"><b>5 · The ending</b> <em>market → the lit hub, one run</em></div>
            <div className="note">
              One continuous move: the orb travels in from the market scene,
              falls, and the hub powers up straight after — no press, no pause.
              Then a hold, the nodes light, and scroll is handed back.
              Total <b>{total.toFixed(2)}s</b> from leaving the market.
            </div>
            <label title={`${exitFile}\nthe film clip that carries market → the orb, before the fall`}>
              <span>Orb arrives (from market)</span>
              <input
                type="number" step={0.05} min={0.1} onWheel={noSpin}
                value={exitSecs.toFixed(2)}
                onChange={(e) => {
                  if (e.target.value === "") { setLegSeconds(exitFile, undefined); return; }
                  const v = parseFloat(e.target.value);
                  if (!isNaN(v) && v > 0) setLegSeconds(exitFile, v);
                }}
              />
              <b className="u">s</b>
            </label>
            {ECOSYSTEM.map((s) => (
              <label key={s.key} title={s.hint}>
                <span>{s.label}</span>
                {num(t[s.key], (n) => setTiming({ [s.key]: n } as Partial<Timing>), s.step)}
                <b className="u">{s.unit}</b>
              </label>
            ))}
          </>
        );
      })()}

      <div className="grp"><b>6 · Ecosystem → Contact</b> <em>the white void</em></div>
      <div className="note">
        One continuous scroll from the lit hub to the form — no gate. It is
        scroll-paced, not auto-played, because five lines of copy read past on
        the way; this caps how fast it can move.
      </div>
      {VOID.map((s) => (
        <label key={s.key} title={s.hint}>
          <span>{s.label}</span>
          {num(t[s.key], (n) => setTiming({ [s.key]: n } as Partial<Timing>), s.step)}
          <b className="u">{s.unit}</b>
        </label>
      ))}

      <div className="grp"><b>7 · After submit</b> <em>launch → orbit</em></div>
      <div className="note">
        The 31s launch film plays itself once the form is sent. One knob scales
        its whole tempo; the internal speed bands keep their shape.
      </div>
      {POSTSUBMIT.map((s) => (
        <label key={s.key} title={s.hint}>
          <span>{s.label}</span>
          {num(t[s.key], (n) => setTiming({ [s.key]: n } as Partial<Timing>), s.step)}
          <b className="u">{s.unit}</b>
        </label>
      ))}

      <div className="rd">
        at <b style={{ color: "#5270FF" }}>{stopName}</b>
        {film.stop >= 0 ? ` · stop ${film.stop}` : ""} · {film.resting ? "resting" : "travelling"}
        {isOverridden() ? " · modified" : " · defaults"}
      </div>

      <div className="row">
        <button className="act" onClick={copy}>{copied ? "Copied ✓" : "Copy config"}</button>
        <button className="act ghost" onClick={() => window.location.reload()}>Reload</button>
      </div>
      <div className="row">
        <button className="act ghost" onClick={() => { resetTiming(); force((n) => n + 1); }}>
          Reset to shipped defaults
        </button>
      </div>
    </div>
  );
}
