"use client";

import { useEffect, useState } from "react";
import { NAV } from "@/lib/copy";
import { getLenis } from "@/components/SmoothScroll";

/**
 * Constant fixed nav pill: present from the moment the loader lifts (the orb
 * emerge covers it while playing), including over the stationary idle loop, and
 * throughout the whole site. Items anchor-scroll to page sections via Lenis.
 *
 * ── IT HAS TO INVERT ON WHITE ────────────────────────────────────────────
 * The pill was built for the dark hero and ecosystem: a translucent Cosmos
 * wash with white type. Over the white void that reads as an opaque grey slab
 * with unreadable contrast — and once scroll ends at the Launchpad this pill
 * is the ONLY exit, so it cannot be the thing that stops working.
 *
 * It samples the actual page behind it rather than guessing from scroll
 * position: one canvas read per rAF-throttled scroll event, at the pill's own
 * screen rect, off whichever canvas or video is painting there. Sampling beats
 * hardcoding section ranges, because the sections now change length whenever a
 * clip is retimed.
 */
export default function NavPill() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [onLight, setOnLight] = useState(false);

  /* ── WHICH SECTION IS UNDER THE PILL ──────────────────────────────────
     This used to read the canvas with getImageData to judge the brightness
     behind it. That is a GPU-to-CPU readback, and doing it on every scroll
     event cost 29.8% of the main thread — 13.6 seconds out of 45 while
     scrolling the journey, and the single biggest source of the stutter.
     Sections declare their own tone with data-nav-tone instead, so this is a
     DOM lookup and nothing more. */
  useEffect(() => {
    let raf = 0;
    const sample = () => {
      raf = 0;
      // BELOW the pill, not at it — hit-testing at the pill's own y just finds
      // the pill, which is how it stayed white over the white void.
      const el = document.elementFromPoint(window.innerWidth / 2, 150);
      const owner = el?.closest<HTMLElement>("[data-nav-tone]");
      // KEEP THE LAST KNOWN TONE WHEN NOTHING OWNS THE POINT.
      // This used to read `=== "light"`, so any miss resolved to FALSE — i.e. it
      // asserted "dark" rather than admitting it did not know. A full-screen
      // fixed layer with no tone (this component's own mobile overlay was one)
      // sits over the sample point and produced exactly that miss, which over
      // the white void means white type on white. A miss should change nothing.
      if (owner) setOnLight(owner.dataset.navTone === "light");
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(sample); };
    sample();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    window.addEventListener("lumin:navTone", sample);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      window.removeEventListener("lumin:navTone", sample);
    };
  }, []);

  const ink = onLight ? "var(--c-cosmos)" : "#fff";

  /** The trace palette, per tone. Over the white void a glow has nothing to
   *  bite on — spreading white light on white just greys the letters — so that
   *  side carries the effect in Supernova ink and a solid rail instead, and
   *  the bloom is dialled almost out. See globals.css § NAV TAB. */
  const trace = onLight
    ? {
        "--nav-hot": "var(--c-supernova)",
        "--nav-rail": "rgba(82,112,255,0.55)",
        "--nav-spark": "rgba(82,112,255,0.85)",
        "--nav-spark-hot": "#5270ff",
        "--nav-glow": "rgba(82,112,255,0.30)",
        "--nav-wash": "rgba(82,112,255,0.30)",
        "--nav-wash-soft": "rgba(82,112,255,0.12)",
      }
    : {
        "--nav-hot": "#ffffff",
        "--nav-rail": "rgba(140,168,255,0.42)",
        "--nav-spark": "rgba(130,160,255,0.95)",
        "--nav-spark-hot": "#ffffff",
        "--nav-glow": "rgba(120,150,255,0.75)",
        "--nav-wash": "rgba(122,154,255,0.52)",
        "--nav-wash-soft": "rgba(152,178,255,0.18)",
      };

  /** Release every beat gate before navigating.
   *  This is what makes the nav bar a REAL exit. Gated sections suppress wheel
   *  and touch and actively pin scroll back to the held beat; without this the
   *  nav would start a scroll and the still-attached handler would yank it
   *  straight back — an exit that looks like it works and silently undoes
   *  itself, which is worse than none. It also replaces the Escape key and the
   *  timeout ceiling, deliberately: the nav is always on screen, so it is the
   *  one exit worth trusting. */
  const releaseGates = () => window.dispatchEvent(new CustomEvent("lumin:releaseGates"));

  /** Back to the very beginning — the whole film, from the top.
   *  A scroll to 0 is not enough: by the time anyone wants this, products have
   *  been caught, the ecosystem has been activated and the Launchpad has taken
   *  the screen. A reload is the only thing that puts every one of those back
   *  to its opening state, and the frames are already cached so it is quick. */
  const goHome = () => {
    setMenuOpen(false);
    releaseGates();
    window.scrollTo(0, 0);
    window.location.reload();
  };

  /** Anchors that are STATES, not scroll positions.
   *  The hub being activated, the Launchpad owning the screen and the orbit
   *  having arrived are all things the sections hold internally — no scrollY
   *  expresses them, so scrolling to a y would land in the right place with
   *  the wrong state (a dead pad, a form that never mounted). Each section
   *  listens for its own name and puts itself there. */
  const JUMPS: Record<string, string> = {
    "#ecosystem": "ecosystem",
    "#cta": "cta",
    "#schedule": "schedule",
  };

  const go = (anchor: string) => {
    setMenuOpen(false);
    if (anchor === "#home") return goHome();

    const jump = JUMPS[anchor];
    if (jump) {
      releaseGates();
      window.dispatchEvent(new CustomEvent("lumin:jumpTo", { detail: jump }));
      return;
    }
    // The tabs become their own PAGES — the main page stays the cinematic
    // experience end to end. Nothing to scroll to here yet, so a tab is inert
    // until its page exists rather than dumping the visitor mid-film.
    const el = document.querySelector(anchor);
    if (!el) return;
    releaseGates();
    const lenis = getLenis();
    if (lenis) lenis.scrollTo(el as HTMLElement, { offset: 0 });
    else el.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <>
      <header
        className="nav-pill-shell fixed left-1/2 z-50 max-w-[1176px] -translate-x-1/2"
        style={{ top: "var(--nav-top)" }}
      >
        <div
          className="relative flex h-[64px] items-center justify-between rounded-[8px] px-5"
          style={{
            background: onLight ? "rgba(255,255,255,0.52)" : "rgba(33,33,33,0.42)",
            border: onLight ? "1px solid rgba(33,33,33,0.10)" : "1px solid transparent",
            backdropFilter: "blur(30px)", WebkitBackdropFilter: "blur(30px)",
            transition: "background 0.45s ease, border-color 0.45s ease",
          }}
        >
          <button
            onClick={goHome}
            className="flex items-center gap-2.5"
            aria-label="Lumin — back to top"
          >
            {/* B&W Lumin logo lockup — white mark reads clean on the dark pill */}
            <img
              src="/assets/lumin-icon.png" alt=""
              className="h-6 w-6 transition-[filter] duration-500"
              style={{ filter: onLight ? "invert(1)" : "none" }}
            />
            <span
              className="font-nav text-[18px] font-bold tracking-tight transition-colors duration-500"
              style={{ color: ink }}
            >lumin</span>
          </button>

          <nav
            /* CENTRED ON THE PILL, not on what is left over.
               `justify-between` put the tabs wherever the logo and the CTA
               happened to leave room, so they sat left of centre and would move
               again the moment either flank changed width. Absolute centring is
               independent of both. */
            className="font-nav absolute left-1/2 hidden -translate-x-1/2 items-center gap-5 text-[13px] font-medium lg:flex"
            style={{
              color: onLight ? "rgba(33,33,33,0.82)" : "rgba(255,255,255,0.9)",
              ...(trace as React.CSSProperties),
            }}
          >
            {NAV.items.map((item) => (
              <button
                key={item.label}
                onClick={() => go(item.anchor)}
                className="nav-tab"
              >
                <span className="nav-tab-ink">{item.label}</span>
                <span className="nav-tab-track" aria-hidden="true">
                  <span className="nav-tab-spark" />
                </span>
              </button>
            ))}
          </nav>

          <div className="hidden items-center lg:flex">
            <button
              className="btn btn-primary"
              onClick={() => {
                window.dispatchEvent(new CustomEvent("lumin:preselect", { detail: "Product Demo" }));
                go("#cta");
              }}
            >
              {NAV.cta1}
            </button>
          </div>

          {/* mobile hamburger */}
          <button
            className="flex h-10 w-10 flex-col items-center justify-center gap-1.5 lg:hidden"
            onClick={() => setMenuOpen((o) => !o)}
            aria-label="Menu"
            aria-expanded={menuOpen}
          >
            <span className={`h-[2px] w-6 transition-transform ${menuOpen ? "translate-y-[4px] rotate-45" : ""}`} style={{ background: ink }} />
            <span className={`h-[2px] w-6 transition-transform ${menuOpen ? "-translate-y-[4px] -rotate-45" : ""}`} style={{ background: ink }} />
          </button>
        </div>
      </header>

      {/* mobile menu overlay */}
      {menuOpen && (
        <div
          className="fixed inset-0 z-[60] flex flex-col justify-center gap-6 px-10 lg:hidden"
          // the overlay is always dark, so it always takes the dark palette —
          // and it must SAY so, because it covers the tone sample point. While
          // it declared nothing, opening the menu made the sampler find no
          // owner at all.
          data-nav-tone="dark"
          style={{
            background: "rgba(33,33,33,0.97)",
            "--nav-hot": "#ffffff",
            "--nav-rail": "rgba(140,168,255,0.42)",
            "--nav-spark": "rgba(130,160,255,0.95)",
            "--nav-spark-hot": "#ffffff",
            "--nav-glow": "rgba(120,150,255,0.75)",
            "--nav-wash": "rgba(122,154,255,0.52)",
            "--nav-wash-soft": "rgba(152,178,255,0.18)",
          } as React.CSSProperties}
        >
          {NAV.items.map((item) => (
            <button
              key={item.label}
              onClick={() => go(item.anchor)}
              className="nav-tab type-step self-start text-left text-white"
            >
              <span className="nav-tab-ink">{item.label}</span>
              <span className="nav-tab-track" aria-hidden="true">
                <span className="nav-tab-spark" />
              </span>
            </button>
          ))}
          <div className="mt-4 flex gap-3">
            <button className="btn btn-primary" onClick={() => go("#cta")}>{NAV.cta1}</button>
          </div>
        </div>
      )}
    </>
  );
}
