"use client";

import { Fragment, useEffect, useLayoutEffect, useRef, useState } from "react";
import { gsap, ScrollTrigger } from "@/lib/motion";
import { createSceneStepper, type SceneStepper } from "@/lib/sceneStepper";
import SceneFilm, { type SceneFilmHandle } from "@/components/hero/SceneFilm";
import {
  STOPS, NODES, CAPTIONS, briefFor, SRC_W, SRC_H, type Brief, type NodeAnchor,
} from "@/lib/heroFilm";
import { HERO_TO_PAGE } from "@/lib/productPages";

/**
 * THE HERO FILM — the approved 4K sequence, played as one continuous movie
 * with ten interactive dwell points.
 *
 * ── WHAT REPLACED WHAT ───────────────────────────────────────────────────
 * This used to be a 478-frame WebP strip scrubbed by scroll, with small
 * `scene-map-*.mp4` loops fading in ON TOP of the frozen strip at each stop.
 * That whole model is gone. It cannot express the approved package, which is 22
 * discrete clips: the picture is now VIDEO end to end, and the transitions play
 * at their own authored 24fps rather than being dragged by a scrollbar.
 *
 * The scroll position still moves, and that is deliberate — engage/disengage,
 * the resize re-pin and the handoff into `EcosystemSequence` are all keyed off
 * it — but it is bookkeeping now, paced to the clip instead of pacing it.
 *
 * ── THE CONTRACT THAT DID NOT CHANGE ─────────────────────────────────────
 * One deliberate gesture advances exactly one leg to exactly one stop. Input
 * arriving during travel is discarded, never queued. The transition finishes
 * regardless of how hard or how often you keep scrolling. The stop then parks
 * and its idle loops natively until a fresh gesture. Reverse works the same way
 * and plays real reversed footage. All of that still lives in
 * `lib/sceneStepper.ts` and none of its arming logic was touched.
 */

/** the ten resting points, evenly spaced across the pinned span.
 *  Even spacing is right now that a leg's LENGTH comes from its clip rather
 *  than from how far apart two anchors happen to sit. The trailing slot is
 *  headroom so the last stop is not sitting on the exit boundary. */
const ANCHORS = STOPS.map((_, i) => (i + 1) / (STOPS.length + 1));

/**
 * ONE CARD, USED EVERYWHERE.
 *
 * A paired stop is one composition: side by side when it fits, otherwise a
 * centered stack. Both cases stay horizontally centered as a GROUP.
 *
 * The card itself is now identical whether it appears alone or in a pair. It
 * used to differ in width, height, padding, gap, type scale and media size, so
 * Station and Connect were visibly different objects rather than the same
 * object twice — and a paired card was pinned to a FIXED height (226 in a row,
 * 178 stacked) that had nothing to do with its content. Height is measured now,
 * exactly as the single card's already was, and the two fixed heights are gone.
 */
const CARD_W = 300;
const PAIR = { rowBreakpoint: 1024, gap: 18 };
/** used only for the first paint of a stop, before the real height is known;
 *  deliberately generous so a card errs high and settles down */
const CARD_H_ESTIMATE = 210;

/** map a source-space point to screen, matching object-fit:cover + object-position */
function coverPoint(vw: number, vh: number, sx: number, sy: number, focalPct: number) {
  const scale = Math.max(vw / SRC_W, vh / SRC_H);
  const drawnW = SRC_W * scale;
  const drawnH = SRC_H * scale;
  // object-position places the overflow according to the focal percentage —
  // the same arithmetic the browser uses, so the node lands on the object at
  // every width instead of only at the one it was measured on.
  const left = (vw - drawnW) * (focalPct / 100) + sx * scale;
  const top = (vh - drawnH) * 0.5 + sy * scale;
  return { left, top, scale };
}

/** Remember where the visitor was when they left, so the product page can
 *  offer a way BACK THERE rather than always dumping them at the ecosystem.
 *  sessionStorage because it survives the navigation and dies with the tab. */
const rememberReturn = (hash: string) => {
  try { sessionStorage.setItem("lumin:returnTo", hash); } catch { /* private mode */ }
};

const clamp = (v: number, lo: number, hi: number) => (hi < lo ? (lo + hi) / 2 : Math.min(Math.max(v, lo), hi));

export default function Hero() {
  const sectionRef = useRef<HTMLElement>(null);
  const filmRef = useRef<SceneFilmHandle>(null);
  const stepperRef = useRef<SceneStepper | null>(null);

  const [tier, setTier] = useState<"1080" | "720">("1080");
  const [vp, setVp] = useState({ w: 0, h: 0 });
  /** which stop we are PARKED on and settled; -1 = the opening orb, and
   *  -1 also whenever the film is travelling. */
  const [sceneIdx, setSceneIdx] = useState(-1);
  const [resting, setResting] = useState(false);
  /** the caption riding over the current leg; cleared on arrival so the brief
   *  owns the parked frame, exactly as before. */
  const [legCaption, setLegCaption] = useState<string | null>(null);
  const [openingDone, setOpeningDone] = useState(false);
  /**
   * THE OPENING ORB IS A REST STATE, AND IT NEEDS THE PROMPT MOST.
   *
   * Every stop announces itself through the stepper's `onArrive`, which is what
   * `resting` is keyed off. The orb has no arrival to announce — the film is
   * parked there from the first frame, before any gesture exists — so the one
   * screen where the visitor has been told nothing at all was the one screen
   * with no "Scroll to continue" on it. A film that will not move until it is
   * asked is indistinguishable from a page that has frozen, which is the exact
   * reason the prompt is load-bearing at every other stop.
   *
   * This tracks it off the PLAYER rather than the scroll: `onIdleStart(-1)`
   * fires whenever the orb idle begins looping, both on the first park and on
   * a step back up to it. The scroll cannot report the second case — landing on
   * `section.offsetTop` disengages the stepper before it can say anything.
   */
  const [orbResting, setOrbResting] = useState(false);
  /** Arriving at /#product-<stop> is a real page load. The film must not play
   *  its opening on the way to the scene the visitor asked for. */
  const [stopCover, setStopCover] = useState(false);
  /**
   * THE BRIEF'S REAL HEIGHT, MEASURED — never estimated.
   *
   * This was a hardcoded guess (300 on mobile, 264 above it) and the guess was
   * wrong: the cards actually render 332-350 tall on a 390px viewport, because
   * the proposition and the three specs wrap differently at every width. The
   * clamp was therefore computing its bottom bound from a card 50px shorter
   * than the real one, and four briefs on mobile — Trainer, Fuel, Station and
   * Academy — hung 25px below the safe band they were supposed to be inside.
   *
   * Copy length is not knowable ahead of layout, so any constant here is a
   * guess that will drift the next time a brief is reworded. Measuring is the
   * only version of this that stays true.
   */
  const briefRef = useRef<HTMLAnchorElement>(null);
  const [briefH, setBriefH] = useState(0);

  useEffect(() => {
    const on = () => setVp({ w: window.innerWidth, h: window.innerHeight });
    on();
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);

  /** 720p on phones: not for bandwidth so much as for the DECODER, which is
   *  the thing that actually falls over when several 1080p streams are held
   *  open on a mid-range handset. */
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const apply = () => setTier(mq.matches ? "720" : "1080");
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  useEffect(() => {
    const onEmerge = () => setOpeningDone(true);
    if ((window as unknown as { __luminEmergeDone?: boolean }).__luminEmergeDone) onEmerge();
    else window.addEventListener("lumin:emergeDone", onEmerge, { once: true });
    return () => window.removeEventListener("lumin:emergeDone", onEmerge);
  }, []);


  useEffect(() => {
    const section = sectionRef.current!;

    /* PARK WHERE THE VISITOR ASKED FOR, NOT ON THE ORB.
       This used to park on the opening orb unconditionally and let the deep
       link swap to the real stop afterwards — so returning from a product page
       played the opening for the better part of a second and THEN cut to the
       gym scene. Resolving the target first means the orb is never loaded on
       that path at all. */
    const stopFromHash = () => {
      const m = /^#product-(.+)$/.exec(window.location.hash);
      if (!m) return -1;
      const want = m[1].toLowerCase();
      return STOPS.findIndex(
        (st) => st.id === want || st.products.some((pr) => pr.toLowerCase().replace(/\s+/g, "-") === want),
      );
    };
    const initialStop = stopFromHash();
    /* EXACTLY ONE PARK IS ISSUED PER LOAD.
       This used to park unconditionally HERE and then park again for the hash a
       couple of frames later — two loads racing for the same stop on the same
       element, which is the state the black screen came out of. A normal visit
       still parks on the orb here; a deep link parks ONCE below, after the
       geometry refresh, and not before. */
    if (initialStop >= 0) setStopCover(true);
    else filmRef.current?.parkOn(-1).catch(() => {});

    /* THE CURSOR-FOLLOWING SCROLL HINT IS GONE.
       It was a second, redundant prompt: it trailed the pointer saying the same
       thing as the "Scroll to continue" that already sits under every parked
       scene. Two asks for the same gesture, one of them chasing the mouse, read
       as noise over footage this quiet. The per-scene prompt stays because it is
       load-bearing — the film will not move until it is asked to, so a full stop
       has to be distinguishable from a frozen page. */
    const ctx = gsap.context(() => {}, section);

    const stepper = createSceneStepper({
      section,
      anchors: ANCHORS,
      totalFrames: 1, // unused: legSeconds below supplies every leg's length
      legSeconds: (from, to, dir) => filmRef.current?.legSeconds(from, to, dir) ?? 6,
      travel: async (from, to, dir) => {
        try {
          await filmRef.current?.travel(from, to, dir);
        } catch {
          /* A LEG THAT CANNOT DECODE MUST NOT WEDGE THE JOURNEY.
             `travel` rejects if its clip 404s or fails to decode, and that
             rejection propagates out of the stepper's `Promise.all`, so
             `travelling` would stay true for the rest of the session and every
             later gesture would be silently discarded — a film that looks
             frozen rather than one that reports a problem. Recover onto an idle
             so there is a picture, and let the stepper finish the leg. */
          const land = to >= 0 && to < STOPS.length ? to : from;
          await filmRef.current?.parkOn(land).catch(() => {});
        }
      },
      onDepart: (dir, to) => {
        setOrbResting(false);
        setSceneIdx(-1);
        setResting(false);
        const t = typeof to === "number" && to >= 0 && to < STOPS.length ? CAPTIONS[STOPS[to].id] : undefined;
        setLegCaption(t?.text ?? null);
      },
      onPark: () => { setLegCaption(null); },
      onArrive: (i) => { setSceneIdx(i); setResting(true); },
      onExit: () => { setOrbResting(false); setSceneIdx(-1); setResting(false); setLegCaption(null); },
    });
    stepperRef.current = stepper;

    // DEEP LINKS. `#product-station` parks directly on that stop rather than
    // replaying the film up to it — and the next gesture then steps one leg
    // from there, under exactly the same rules as any other stop.
    const hashStop = () => {
      const i = stopFromHash();
      if (i < 0) return;
      filmRef.current?.parkOn(i).catch(() => {});
      stepper.parkAt(i);
    };
    /* RESTORING A STOP — AND NEVER GETTING STUCK DOING IT.
       Three rules, each of which exists because breaking it produced a real
       failure:

       1. THE COVER ALWAYS LIFTS. It is near-black and full-screen, so if the
          restore chain ever breaks the visitor is left staring at nothing. A
          hard ceiling clears it no matter what happens below.
       2. THE HASH IS CONSUMED. It used to stay in the URL, so a refresh
          reproduced the identical state — if that state was wrong, the page was
          unrecoverable and refreshing could not help. Consuming it means a
          reload always returns to a clean film.
       3. ONE PARK, THEN ONE CORRECTION. The retry storm raced the player's own
          token: several parkOn calls in flight meant a later one could be
          invalidated by an earlier one resolving late, which is how it ended up
          sitting on the orb. Refresh geometry first, park once, then verify and
          correct at most once.
       4. THE COVER NEVER LIFTS ONTO A BLANK FILM. Rule 1 is necessary and was
          not sufficient. Both video layers mount with no `src` and no `poster`,
          and the only thing that ever puts a picture on screen is the player's
          swap — so uncovering a film whose park was superseded or rejected
          reveals precisely the black the cover existed to hide. That is why the
          fault stayed "recoverable but not fixed": rule 1 turned a stuck cover
          into a stuck picture. If nothing has painted when we are due to lift,
          force one park and give it a bounded moment, then lift regardless. */
    let ceiling = 0;
    let recovery = 0;
    let recovering = false;
    const uncover = () => {
      window.clearTimeout(ceiling);
      window.clearTimeout(recovery);
      setStopCover(false);
    };
    const lift = () => {
      window.clearTimeout(ceiling);
      const film = filmRef.current;
      if (!film || film.hasPainted()) { uncover(); return; }
      if (recovering) return;                       // one recovery, not one per caller
      recovering = true;
      recovery = window.setTimeout(uncover, 600);   // never wait on it indefinitely
      film.parkOn(initialStop >= 0 ? initialStop : -1).then(uncover, uncover);
    };
    if (initialStop >= 0) {
      ceiling = window.setTimeout(lift, 1800);      // rule 1 — unconditional
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          ScrollTrigger.refresh();                  // geometry before anchoring
          hashStop();
          // rule 2 — a reload from here starts clean
          history.replaceState(null, "", window.location.pathname + window.location.search);
          window.setTimeout(() => {
            // rule 3 — one correction if the anchor did not take
            const want = Math.round(
              section.offsetTop + Math.max(1, section.offsetHeight - window.innerHeight) * ANCHORS[initialStop],
            );
            if (Math.abs(window.scrollY - want) > 8) {
              ScrollTrigger.refresh();
              stepper.parkAt(initialStop);
            }
            lift();
          }, 220);
        }),
      );
    } else {
      hashStop();
    }
    window.addEventListener("hashchange", hashStop);

    return () => {
      window.removeEventListener("hashchange", hashStop);
      window.clearTimeout(ceiling);
      window.clearTimeout(recovery);
      stepper.destroy();
      ctx.revert();
    };
  }, []);

  /* Broadcast where the film is, for the `?tune` panel's readout. One event
     from one place beats threading state through the stepper's callbacks, and
     with no listener attached this is a no-op. */
  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent("lumin:filmstate", { detail: { stop: sceneIdx, resting } }),
    );
  }, [sceneIdx, resting]);

  /* MEASURE THE TALLEST CARD ON THE STOP, not just the first.
     A pair used to be equal-height for the wrong reason: the empty media panel
     carried a 132px min-height, so both cards inherited the same floor. With
     that gone their real content decides, and two propositions of different
     lengths gave two different heights side by side. The max is fed back as a
     min-height so the shorter one grows — never a fixed height, which would
     clip the taller one against the card's own `overflow: hidden`. */
  useLayoutEffect(() => {
    const cards = () => Array.from(document.querySelectorAll<HTMLElement>(".hero-brief"));
    const read = () => {
      const els = cards();
      if (!els.length) { setBriefH(0); return; }
      setBriefH(els.reduce((m, e) => Math.max(m, e.offsetHeight), 0));
    };
    read();
    const ro = new ResizeObserver(read);
    cards().forEach((e) => ro.observe(e));
    return () => ro.disconnect();
  }, [sceneIdx, vp.w, vp.h]);

  /* The film is at rest and asking to be moved: parked on a stop and settled,
     or sitting on the opening orb with the loader out of the way. The
     `openingDone` half matters — the prompt lives at z-6 and the loader at
     z-999, so without it the prompt would simply be revealed already-on rather
     than fading in with the scene it belongs to. */
  const prompted = resting || (orbResting && openingDone);

  const stop = sceneIdx >= 0 ? STOPS[sceneIdx] : undefined;
  const nodes: NodeAnchor[] = stop ? NODES[stop.id] ?? [] : [];
  const paired = nodes.length > 1;

  const renderBriefChildren = (product: string, brief: Brief | undefined) => brief ? (
    <>
      {/* ── HOLOGRAPHIC MATERIALIZATION ────────────────────────────────
             The brief assembles like a projected instrument rather than
             fading in as a card. Order is deliberate and is what sells it:
             the spatial node locks on, the frame's corners snap in, the
             glass interior resolves between them, a scanline sweeps and the
             content lands just behind it, and the connector stem draws last.
             These three layers carry the build; the copy layers ride it. */}
      <span className="hero-brief-glass" aria-hidden="true" />
      <span className="hero-brief-chrome" aria-hidden="true">
        <i /><i /><i /><i />
      </span>
      <span className="hero-brief-scan" aria-hidden="true" />
      {/* The topline carries the suite mark ALONE, on the right. The rail that
          used to sit there ("X powers Y") was the third piece of taxonomy on a
          card that already names the product and lists its specs, and at this
          width it truncated more often than it read. */}
      <span className="hero-brief-topline">
        <span className="hero-brief-tag">{brief.suite}</span>
      </span>
      {/* No media panel. It was a 124px column with a glow and a sheen and
          NOTHING IN IT — its only child, `.hero-brief-media-core`, is
          `display: none` — so a third of every card was reserved for a slot
          that has never had content. The copy takes the full width now and the
          card is smaller in both directions because of it. */}
      <span className="hero-brief-main">
        <span className="hero-brief-copy">
          <span className="hero-brief-name">{product}</span>
          <span className="hero-brief-prop">{brief.proposition}</span>
          <span className="hero-brief-specs">
            {brief.specs.map((spec) => <span key={spec}>{spec}</span>)}
          </span>
        </span>
      </span>
      {/* No CTA row. The whole card is the link — the "EXPLORE X ›" line was
          restating that in words under a card that already reads as clickable,
          and it was the tallest thing on the card after the media panel. */}
    </>
  ) : (
    <>
      <span className="hero-brief-tag">Lumin</span>
      <span className="hero-brief-name">{product}</span>
      <span className="hero-brief-go" aria-hidden="true">›</span>
    </>
  );

  /* ── SAFE AREA ────────────────────────────────────────────────────────────
     Briefs live strictly inside this box: below the nav, above the scroll
     prompt, and never touching the viewport edge. Every position below is
     clamped into it, so a brief cannot leave the screen at any width. */
  const safePad = vp.w < 720 ? 14 : 24;
  const topSafe = vp.w >= 1024 ? 112 : 96;
  const bottomSafe = 124;

  return (
    <>
    {stopCover && (
      <div
        aria-hidden="true"
        style={{ position: "fixed", inset: 0, zIndex: 300, background: "#05070d", pointerEvents: "none" }}
      />
    )}
    <section ref={sectionRef} data-nav-tone="dark" className="relative h-[500vh]" style={{ background: "var(--c-cosmos)" }}>
      <div className="sticky top-0 h-screen overflow-clip">
        {/* the film — two alternating surfaces, exactly one ever visible */}
        <SceneFilm
          ref={filmRef}
          tier={tier}
          /* The idle is ALREADY running when this fires. Nothing here can delay
             it: a stop's brief is gated behind the stepper's settle, which
             happens later and independently.
             The ORB is the exception, and the only thing this reports. It has
             no brief to wait for and no arrival of its own, so the moment its
             idle loops is the moment it is at rest. */
          onIdleStart={(idx) => setOrbResting(idx < 0)}
        />

        {/* ── PRODUCT BRIEFS ───────────────────────────────────────────────
               Neutral white at rest; the suite colour arrives only on
               hover/focus, via the CSS the approved design already uses. */}
        {vp.w > 0 && stop && nodes.length > 0 && (() => {
          const focal = stop.focal;

          if (paired) {
            const cardW = Math.min(CARD_W, vp.w - safePad * 2);
            const rowW = cardW * nodes.length + PAIR.gap * (nodes.length - 1);
            const asRow = vp.w >= PAIR.rowBreakpoint && vp.w - safePad * 2 >= rowW;
            // MEASURED, exactly like the single card — see CARD_H_ESTIMATE.
            const cardH = briefH || CARD_H_ESTIMATE;
            const groupW = asRow ? rowW : cardW;
            const groupH = asRow ? cardH : nodes.length * cardH + (nodes.length - 1) * PAIR.gap;
            const groupLeft = clamp((vp.w - groupW) / 2, safePad, Math.max(safePad, vp.w - groupW - safePad));
            const groupTop = clamp(vp.h * 0.26, topSafe, Math.max(topSafe, vp.h - bottomSafe - groupH));

            return (
              <div key={stop.id} className="pointer-events-none absolute inset-0 z-[4]">
                {nodes.map((n, i) => {
                  const brief = briefFor(n.product);
                  const pt = coverPoint(vp.w, vp.h, n.x, n.y, focal);
                  const tone = brief?.suite === "LUMIN ONE" ? "one" : "pro";
                  const cardLeft = groupLeft + (asRow ? i * (cardW + PAIR.gap) : 0);
                  const cardTop = groupTop + (asRow ? 0 : i * (cardH + PAIR.gap));
                  const dockRight = pt.left >= cardLeft + cardW / 2;
                  const dockX = dockRight ? cardLeft + cardW : cardLeft;
                  const dockY = cardTop + cardH / 2;
                  const bend = dockRight ? dockX + 20 : dockX - 20;
                  const href = n.product.toLowerCase().replace(/\s+/g, "-");
                  return (
                    <Fragment key={n.product}>
                      {/* The elbow docks on the card EDGE and never enters it,
                          so no line can cross the text inside. */}
                      <svg className="absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
                        <polyline points={`${pt.left},${pt.top} ${bend},${dockY} ${dockX},${dockY}`}
                          fill="none" pathLength={1}
                          stroke={tone === "one" ? "rgba(176,118,214,0.68)" : "rgba(116,174,255,0.64)"}
                          strokeWidth="1" className="hero-cue-line"
                          style={{ filter: tone === "one" ? "drop-shadow(0 0 6px rgba(134,51,153,0.72))" : "drop-shadow(0 0 5px rgba(65,128,255,0.7))" }} />
                        <circle cx={pt.left} cy={pt.top} r="4.5" fill="none" stroke={tone === "one" ? "#f1dcff" : "#cfe2ff"} strokeWidth="1.4" className="hero-cue-ring" />
                        <circle cx={pt.left} cy={pt.top} r="3" fill={tone === "one" ? "#d9b8f0" : "var(--c-supernova)"} className="hero-cue-core" />
                      </svg>
                      <a ref={i === 0 ? briefRef : undefined}
                        href={`/products/${HERO_TO_PAGE[href] ?? href}`}
                        onClick={() => rememberReturn(`#product-${stop.id}`)}
                        className={`hero-brief pointer-events-auto absolute${brief ? " hero-brief--hud" : ""}`}
                        data-side="r" data-suite={tone} data-product={href} data-layout={asRow ? "row" : "stack"}
                        /* `minHeight`, never `height`: the pair matches the
                           taller of the two and the taller one is never clipped */
                        style={{ position: "absolute", left: cardLeft, top: cardTop, width: cardW, minHeight: briefH || undefined }}>
                        {renderBriefChildren(n.product, brief)}
                      </a>
                    </Fragment>
                  );
                })}
              </div>
            );
          }

          const n = nodes[0];
          const brief = briefFor(n.product);
          const pt = coverPoint(vp.w, vp.h, n.x, n.y, focal);
          const tone = brief?.suite === "LUMIN ONE" ? "one" : "pro";
          // The SAME width a paired card gets — this was 410 against their 360.
          const briefW = Math.min(CARD_W, vp.w - safePad * 2);
          // Measured on the previous paint; the first paint of a stop falls back
          // to a deliberately GENEROUS estimate, so the card is never placed too
          // low and then corrected upward — it errs high and settles down.
          const h = briefH || CARD_H_ESTIMATE;
          // Every brief is horizontally centered; the anchor only ever decides
          // which SIDE the connector docks on, never where the card sits.
          const cy = clamp(pt.top + (n.y > SRC_H * 0.55 ? -170 : 190), topSafe + h / 2, vp.h - bottomSafe - h / 2);
          const dockRight = pt.left >= vp.w / 2;
          const dockX = dockRight ? vp.w / 2 + briefW / 2 : vp.w / 2 - briefW / 2;
          const bend = dockRight ? dockX + 22 : dockX - 22;
          const href = n.product.toLowerCase().replace(/\s+/g, "-");

          return (
            <div key={stop.id} className="pointer-events-none absolute inset-0 z-[4]">
              {/* Companion is centered AND stemless — no connector to any one
                  machine, because the responsive thing is the floor itself. */}
              {!n.centered && (
                <svg className="absolute inset-0 h-full w-full overflow-visible" aria-hidden="true">
                  <polyline points={`${pt.left},${pt.top} ${bend},${pt.top} ${dockX},${cy}`}
                    fill="none" pathLength={1}
                    stroke={tone === "one" ? "rgba(176,118,214,0.68)" : "rgba(116,174,255,0.64)"}
                    strokeWidth="1" className="hero-cue-line"
                    style={{ filter: tone === "one" ? "drop-shadow(0 0 6px rgba(134,51,153,0.72))" : "drop-shadow(0 0 5px rgba(65,128,255,0.7))" }} />
                  <circle cx={pt.left} cy={pt.top} r="4.5" fill="none" stroke={tone === "one" ? "#f1dcff" : "#cfe2ff"} strokeWidth="1.4" className="hero-cue-ring" />
                  <circle cx={pt.left} cy={pt.top} r="3" fill={tone === "one" ? "#d9b8f0" : "var(--c-supernova)"} className="hero-cue-core" />
                </svg>
              )}
              <a ref={briefRef} href={`/products/${HERO_TO_PAGE[href] ?? href}`}
                onClick={() => rememberReturn(`#product-${stop.id}`)}
                className={`hero-brief pointer-events-auto absolute${brief ? " hero-brief--hud" : ""} hero-brief--centered`}
                data-side="center" data-suite={tone} data-product={href}
                style={{ position: "absolute", left: "50%", top: n.centered ? "46%" : cy, width: briefW, transform: "translate(-50%, -50%)" }}>
                {renderBriefChildren(n.product, brief)}
              </a>
            </div>
          );
        })()}

        {/* ── CAPTION ──────────────────────────────────────────────────────
               Rides over the travel and clears on arrival, so the caption and
               the brief are never on screen together. */}
        <div className="pointer-events-none absolute inset-x-0 z-[2]" style={{ top: "68vh" }}>
          <h2 className="type-step mx-auto max-w-[46rem] px-6 text-center text-white"
            style={{
              opacity: legCaption ? 1 : 0,
              transform: legCaption ? "translateY(0)" : "translateY(10px)",
              transition: "opacity .5s ease, transform .5s ease",
              textShadow: "0 2px 24px rgba(10,10,15,0.75), 0 1px 4px rgba(10,10,15,0.6)",
            }}>
            {legCaption ?? ""}
          </h2>
        </div>

        {/* ── SCROLL TO CONTINUE ───────────────────────────────────────────
               The film will not move until it is asked to, so the ask has to be
               on screen — without it a full stop is indistinguishable from a
               page that has frozen. Briefs are clamped clear of this band. */}
        <div className="pointer-events-none absolute inset-x-0 bottom-[5vh] z-[6] flex justify-center"
          style={{
            opacity: prompted ? 1 : 0,
            transform: prompted ? "translateY(0)" : "translateY(8px)",
            transition: "opacity .45s ease, transform .45s ease",
          }}
          aria-hidden={!prompted}>
          <span className="hero-continue font-nav">
            Scroll to continue
            <i className="hero-continue-chev" aria-hidden="true" />
          </span>
        </div>

        <div className="hero-film-grade pointer-events-none absolute inset-0" />
      </div>

    </section>
    </>
  );
}
