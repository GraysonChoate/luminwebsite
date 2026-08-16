/**
 * EVERY TIMING NUMBER IN THE JOURNEY, IN ONE PLACE AND ADJUSTABLE AT RUNTIME.
 *
 * The values below used to be four separate sets of module constants — the
 * loader's lift, the player's arrival fade, the stepper's gesture thresholds and
 * the per-clip handoff frames. Each was reachable only by editing its file and
 * waiting for a rebuild, which is a poor way to dial a sequence you have to
 * WATCH to judge.
 *
 * So they are read through here instead, at the point of use rather than at
 * module load, and `TimingTuner` (mounted on `?tune`) writes to the same store.
 * Nothing about the defaults changed; this only made them reachable.
 *
 * ── THE DEFAULTS ARE STILL THE SOURCE OF TRUTH ───────────────────────────
 * Overrides live in localStorage and are a DEV instrument, not configuration.
 * A visitor who has never opened the tuner gets exactly the constants below.
 * When a value is dialled in, copy it back into this file — the tuner's "Copy
 * config" button emits it paste-ready — rather than leaving it in a browser.
 */

export type Timing = {
  /** seconds the opening emerge plays before handing to the orb idle */
  loaderLiftAt: number;
  /** milliseconds the loader takes to dissolve away once it lifts */
  loaderFadeMs: number;
  /** the transition-to-idle ramp at the end of every leg */
  arrivalFadeMs: number;
  /** delay between a stop parking and its product brief appearing */
  settleMs: number;
  /** input must stop this long before a new gesture counts */
  quietMs: number;
  /** …unless it has been arriving unbroken for this long */
  sustainMs: number;
  /** once armed, this much push is a gesture */
  minPush: number;

  /* ── THE ECOSYSTEM, AFTER THE ORB LANDS ───────────────────────────────
     The descent now fires the activation itself, so everything from the orb
     touching down to the hub handing scroll back is one unbroken run with no
     button in the middle of it. These four numbers are that run. */
  /** the descent's own length — the orb falling to the floor */
  ecoDescentS: number;
  /** the gated activation: the hub powering up, unskippable */
  ecoActivationS: number;
  /**
   * Frames trimmed off the END of the descent — the stretch where the orb has
   * already landed and is sitting still. The approved descent footage settles
   * ~28 frames before its end; most of that is the orb decelerating (which
   * should stay), but the last stretch is frozen. Trimming it is what removes
   * the "pause between the orb falling and the hub powering up." Skipped from
   * DISPLAY only — the scroll, the lock and the gate math are untouched.
   */
  ecoDescentTrimEnd: number;
  /** frames trimmed off the START of the activation — the hub sitting static
   *  before it begins to build. The other half of that same pause. */
  ecoActivationTrimStart: number;
  /** hold after the activation lands, so the release is not abrupt */
  ecoHoldMs: number;
  /** then the nodes light and the page is handed back */
  ecoCueDelayMs: number;

  /* ── ECOSYSTEM → CONTACT: the white void ──────────────────────────────
     Unlike the ending, the void is SCROLL-paced on purpose — it carries five
     lines of copy the visitor reads at their own pace, so it is not auto-played.
     Its "timing" is therefore a speed cap, not a duration: how fast the strip
     is allowed to scrub however hard you push. */
  /** ceiling on the void's scrub speed, px of scroll per second */
  voidScrubPxPerSec: number;

  /* ── AFTER SUBMIT: the launch → orbit film ────────────────────────────
     A 31s clip retimed by internal speed bands (see BANDS in LaunchpadCTA).
     This multiplies every band at once — the whole post-submit sequence's
     tempo in one number. 1 = the authored band rates; 2 = twice as fast. */
  postSubmitRate: number;
};

/** Shipped values. Editing these changes the site; the tuner does not. */
export const TIMING_DEFAULTS: Timing = {
  // 2.0 + 1.0 = the loader is fully clear at 3.00s, which is the three seconds
  // originally asked for — the emerge is shorter and the dissolve longer, so
  // the handoff into the orb idle is carried by a real fade rather than a cut.
  loaderLiftAt: 2.0,
  loaderFadeMs: 1000,
  // 50/50: the arrival now reads as a cut that lands rather than a settle, and
  // the brief arrives with the picture instead of a beat behind it.
  arrivalFadeMs: 50,
  settleMs: 50,
  quietMs: 320,
  // 2000 is under the ~2500ms a momentum tail can live, so on paper a tail
  // could now reach it. In practice it cannot: this budget only starts counting
  // from the first input AFTER a leg ends, and `disarm` skips both timers
  // entirely when nothing has been heard for longer than a tail lasts — so the
  // only way to reach it is to keep scrolling deliberately.
  sustainMs: 2000,
  minPush: 25,
  // Dialled fast: the authored 24fps length of each strip is 6.0417s (145
  // frames); these run them well above native, which is the intended pace.
  ecoDescentS: 2,
  ecoActivationS: 3,
  // Measured: the descent's last ~8 frames and the activation's first ~5 are
  // frozen. These defaults drop that dead beat while keeping the orb's landing
  // deceleration. Dial in the preview — too high and the orb slams / the hub
  // jumps; too low and the pause returns.
  ecoDescentTrimEnd: 8,
  ecoActivationTrimStart: 5,
  ecoHoldMs: 50,
  ecoCueDelayMs: 300,
  voidScrubPxPerSec: 300,
  postSubmitRate: 1,
};

/**
 * Per-clip handoff overrides, keyed by filename.
 *
 * `undefined` (absent) means "use the HANDOFF_FRAME table in heroFilm.ts".
 * `null` means "play this clip to its last frame". A number is the frame to
 * hand over on. Kept separate from the scalars above because the table it
 * overrides lives with the footage it describes.
 */
export type HandoffOverrides = Record<string, number | null>;

/**
 * Per-clip wall-clock length for a leg, in seconds.
 *
 * SEPARATE FROM THE HANDOFF ON PURPOSE. The handoff decides WHICH FRAMES play
 * and is bounded by continuity — the last frame has to match the idle it cuts
 * to. This decides HOW LONG those frames take, which continuity does not
 * constrain at all, because every frame still plays and the seam still lands on
 * the same picture. Shortening a leg through the handoff means showing less of
 * it; shortening it here means showing all of it, faster.
 */
export type LegSecondsOverrides = Record<string, number>;

const KEY = "lumin:timing";

type Store = { timing: Timing; handoff: HandoffOverrides; legSeconds: LegSecondsOverrides };

let store: Store = { timing: { ...TIMING_DEFAULTS }, handoff: {}, legSeconds: {} };
let loaded = false;
const listeners = new Set<() => void>();

/** Read persisted overrides once, lazily, and never on the server. */
function hydrate() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw) as Partial<Store>;
    // Merge rather than replace: a stored blob written by an older build must
    // not be able to delete a key that has since been added to the defaults.
    store = {
      timing: { ...TIMING_DEFAULTS, ...(parsed.timing ?? {}) },
      handoff: { ...(parsed.handoff ?? {}) },
      legSeconds: { ...(parsed.legSeconds ?? {}) },
    };
  } catch {
    /* malformed or unavailable — the defaults are already in place */
  }
}

function persist() {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(KEY, JSON.stringify(store));
  } catch {
    /* private mode: the session still works, it just will not survive reload */
  }
}

function emit() {
  listeners.forEach((fn) => fn());
}

/** The live values. Call this AT THE POINT OF USE, never at module load. */
export function timing(): Timing {
  hydrate();
  return store.timing;
}

/** The live handoff override for a clip, or `undefined` if it has none. */
export function handoffOverride(file: string): number | null | undefined {
  hydrate();
  return Object.prototype.hasOwnProperty.call(store.handoff, file)
    ? store.handoff[file]
    : undefined;
}

export function allHandoffOverrides(): HandoffOverrides {
  hydrate();
  return { ...store.handoff };
}

/** The live wall-clock length for a leg, or `undefined` to play at 24fps. */
export function legSecondsOverride(file: string): number | undefined {
  hydrate();
  return store.legSeconds[file];
}

export function allLegSecondsOverrides(): LegSecondsOverrides {
  hydrate();
  return { ...store.legSeconds };
}

/** Pass `undefined` to drop the override and return the leg to authored speed. */
export function setLegSeconds(file: string, secs: number | undefined) {
  hydrate();
  const next = { ...store.legSeconds };
  if (secs === undefined) delete next[file];
  else next[file] = secs;
  store = { ...store, legSeconds: next };
  persist();
  emit();
}

export function setTiming(patch: Partial<Timing>) {
  hydrate();
  store = { ...store, timing: { ...store.timing, ...patch } };
  persist();
  emit();
}

/** Pass `undefined` to drop the override and fall back to the shipped table. */
export function setHandoff(file: string, frame: number | null | undefined) {
  hydrate();
  const next = { ...store.handoff };
  if (frame === undefined) delete next[file];
  else next[file] = frame;
  store = { ...store, handoff: next };
  persist();
  emit();
}

export function resetTiming() {
  store = { timing: { ...TIMING_DEFAULTS }, handoff: {}, legSeconds: {} };
  persist();
  emit();
}

/** True when any value differs from what the site ships with. */
export function isOverridden(): boolean {
  hydrate();
  if (Object.keys(store.handoff).length) return true;
  if (Object.keys(store.legSeconds).length) return true;
  return (Object.keys(TIMING_DEFAULTS) as (keyof Timing)[]).some(
    (k) => store.timing[k] !== TIMING_DEFAULTS[k],
  );
}

export function subscribeTiming(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

/** The tuner is opt-in per page load and leaves no trace when absent. */
export function isTuning(): boolean {
  if (typeof window === "undefined") return false;
  return new URLSearchParams(window.location.search).has("tune");
}
