"use client";

import { useEffect, useRef, useState } from "react";
import { gsap } from "@/lib/motion";
import { timing } from "@/lib/timing";

/**
 * Opening loader (z-999) — plays the "Orb Emerge" clip full-screen on black,
 * then lifts, revealing the hero's looping "Orb Stationary" idle beneath it.
 * Signals `lumin:emergeDone` on lift (the hero ungates its scroll hint on it).
 * Escape hatches: play to `ended`, wheel/touch skip after a floor, hard cap,
 * instant drop when the tab is hidden.
 */
const MIN_SHOW = 0.8; // seconds — floor before a wheel/touch may skip the emerge
const MAX_WAIT = 13; // seconds — hard cap even if the clip never fires `ended`
/**
 * ── WHEN THIS HANDS OVER, AND WHAT THAT COSTS ────────────────────────────
 * The lift time and the dissolve length are `loaderLiftAt` / `loaderFadeMs` in
 * `lib/timing.ts`, so the `?tune` panel can dial them; the numbers behind the
 * shipped values are here, with the footage they describe.
 *
 * The clip's own speed is untouched — it simply hands over sooner. The visitor
 * is covered for the lift PLUS the dissolve, so at the shipped 3.0s + 0.7s the
 * loader is fully out of the way at ~3.7s.
 *
 * The emerge runs 10.03s and never actually settles: the orb keeps breathing
 * right to the last frame, and its per-frame motion RISES across the clip
 * rather than falling (0.11/255 in the first second, 0.74 in the last). So
 * there is no natural rest point to hand over on, and the cut costs more the
 * earlier it is made. Mean luma difference against the idle loop's first frame:
 *
 *      lift at 2.3s   9.77  (3.8%)
 *      lift at 3.0s   8.82  (3.5%)   <- shipped
 *      lift at 4.0s   8.11  (3.2%)
 *      lift at 8.0s   6.06  (2.4%)   <- previous value
 *
 * The film's SEAM LEDGER holds hard cuts to under 3%, and 3.0s is outside that
 * at 3.5%. It is allowed here because this is NOT a hard cut: the loader
 * dissolves, which is far more forgiving than the instant handoffs that
 * standard was written for. If the step ever reads as a blink, the fix is
 * either to lengthen the dissolve or to raise the emerge's `playbackRate` so
 * more of the arc plays inside the same three seconds — at rate 2.0 the
 * handoff lands at 2.8%, back inside the ledger's bound.
 */

export default function PageLoader() {
  const rootRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [videoFailed, setVideoFailed] = useState(false);
  /**
   * SKIP THE OPENING WHEN THE VISITOR ASKED FOR SOMEWHERE ELSE.
   *
   * This loader sits at z-[999], above everything, and plays the orb-emerge
   * clip on every load. That is right for arriving at the film's start — and
   * wrong for a deep link: returning from a product page to `#ecosystem` or to
   * `#product-<stop>` made the visitor sit through the whole opening before
   * being taken where the link said. The sections below cover their own
   * arrivals, but their covers are BENEATH this one, so nothing they did could
   * help. Deep links start already-lifted.
   */
  const deepLink =
    typeof window !== "undefined" &&
    /^#(ecosystem|product-|cta|schedule)/.test(
      // The hash as it ARRIVED, stashed in <head> — see app/layout.tsx. Reading
      // `location.hash` here instead is a race: Hero strips the hash once it
      // has acted on it, and whether that has happened yet depends on effect
      // ordering rather than on anything meaningful.
      (window as unknown as { __luminInitialHash?: string }).__luminInitialHash ??
        window.location.hash,
    );
  /**
   * ALWAYS FALSE INITIALLY — NEVER `deepLink`.
   *
   * This is a static export: the HTML is prerendered with `typeof window ===
   * "undefined"`, so the server always emits the loader. Seeding this from
   * `deepLink` made the client's first render return `null` instead, and that
   * mismatch left React holding the server's markup — an orphaned full-screen
   * #050508 panel at z-[999] that no later state change could remove, because
   * as far as React was concerned it had already unmounted it.
   *
   * The visible result was a permanent black screen on every deep link: the
   * film parked correctly on the requested stop and played its idle underneath,
   * and nobody could see any of it. Rendering what the server rendered and
   * removing it from an effect keeps the two in agreement, and the extra frame
   * the loader exists for on a deep link is not perceptible.
   */
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (deepLink) {
      // downstream still needs the signal it waits on
      (window as unknown as { __luminEmergeDone?: boolean }).__luminEmergeDone = true;
      window.dispatchEvent(new Event("lumin:emergeDone"));
      /* AND THE LOADER HAS TO ACTUALLY LEAVE.
         This branch used to rely entirely on `useState(deepLink)` having
         initialised to true. It does not: the site is a STATIC EXPORT, so the
         HTML is prerendered with `typeof window === "undefined"` — deepLink
         false, loader present — and hydration keeps that markup. So on every
         deep link the loader stayed mounted at z-[999], full-screen on
         #050508, with no timer scheduled in this branch to ever remove it.
         The film parked correctly on the right stop underneath and nobody
         could see it. "Back to the gym" landed on a black screen. */
      setDone(true);
      return;
    }
    const v = videoRef.current;
    if (v) v.play().catch(() => setVideoFailed(true));

    const start = performance.now();
    let released = false;
    const release = () => {
      if (released) return;
      released = true;
      (window as unknown as { __luminEmergeDone?: boolean }).__luminEmergeDone = true;
      window.dispatchEvent(new Event("lumin:emergeDone"));
      if (document.visibilityState === "hidden") {
        setDone(true);
        return;
      }
      gsap.to(rootRef.current, {
        autoAlpha: 0,
        duration: timing().loaderFadeMs / 1000,
        ease: "power2.inOut",
        onComplete: () => setDone(true),
      });
    };

    const onEnded = () => release();
    v?.addEventListener("ended", onEnded);

    const liftTimer = setTimeout(release, timing().loaderLiftAt * 1000);
    const maxTimer = setTimeout(release, MAX_WAIT * 1000);
    const onIntent = () => {
      if ((performance.now() - start) / 1000 >= MIN_SHOW) release();
    };
    window.addEventListener("wheel", onIntent, { passive: true });
    window.addEventListener("touchstart", onIntent, { passive: true });

    return () => {
      v?.removeEventListener("ended", onEnded);
      window.removeEventListener("wheel", onIntent);
      window.removeEventListener("touchstart", onIntent);
      clearTimeout(liftTimer);
      clearTimeout(maxTimer);
    };
  }, [deepLink]);

  // if the clip fails to decode, don't hold the page — drop after the floor
  useEffect(() => {
    if (!videoFailed) return;
    const t = setTimeout(() => {
      (window as unknown as { __luminEmergeDone?: boolean }).__luminEmergeDone = true;
      window.dispatchEvent(new Event("lumin:emergeDone"));
      setDone(true);
    }, 400);
    return () => clearTimeout(t);
  }, [videoFailed]);

  if (done) return null;

  return (
    <div
      ref={rootRef}
      className="fixed inset-0 z-[999] flex items-center justify-center overflow-hidden"
      style={{ background: "#050508" }}
      aria-hidden="true"
    >
      {!videoFailed && (
        <video
          ref={videoRef}
          src="/media/orb-emerge.mp4"
          muted
          playsInline
          preload="auto"
          onError={() => setVideoFailed(true)}
          className="h-full w-full object-cover"
        />
      )}
    </div>
  );
}
