import { ECO_PRODUCTS, type ProductHud } from "@/lib/ecoProducts";
import { briefFor, type Brief } from "@/lib/heroFilm";

/**
 * PRODUCT PAGES — the destination the hero briefs have always pointed at.
 *
 * ── WHY THIS EXISTS ──────────────────────────────────────────────────────
 * Every product brief in the hero film renders a CTA and links to
 * `#product-<id>`. Until now that anchor matched nothing in the document: the
 * briefs were advertising a destination that did not exist. These pages are
 * that destination.
 *
 * ── COPY IS NOT INVENTED HERE ────────────────────────────────────────────
 * Everything on a product page comes from `ECO_PRODUCTS`, which is already the
 * approved single source of truth for node copy — headline, brief, proof
 * signals, capabilities, intelligence rows and footer. This module adds only
 * the ART DIRECTION each page needs: which approved clip plays behind it, and
 * which suite it belongs to.
 *
 * ── THE TAXONOMY GAP, STATED RATHER THAN PAPERED OVER ────────────────────
 * The ecosystem and the hero film do not describe the same product set:
 *
 *   ecosystem (11)  loops core connect command-center asset-management
 *                   academy move studio station market fuel
 *   hero film (12)  Loops Core Connect "Command Center" "Asset Management"
 *                   Academy Trainer Companion Station Studio Fuel MRKT
 *
 * Nine ids match outright. Two do not: the ecosystem folds Trainer and
 * Companion into a single `move` node, and calls the retail product `market`
 * where the film calls it `MRKT`. Pages are generated from the ECOSYSTEM set
 * because that is where the approved page-length copy lives, and
 * `HERO_TO_PAGE` below maps the film's brief labels onto it so no brief links
 * into a void. Trainer and Companion both resolve to `move` until someone
 * decides whether they are one product or two — that is a product decision,
 * not something to guess at in a route table.
 */

/** which approved idle plays behind each page, as an ambient plate */
const AMBIENT: Record<string, string> = {
  loops: "01-pro-checkin-idle.mp4",
  core: "01-pro-checkin-idle.mp4",
  connect: "02-pro-connect-idle.mp4",
  "asset-management": "03-pro-command-asset-idle.mp4",
  academy: "04-pro-academy-idle.mp4",
  trainer: "05-one-trainer-idle-approved-fallback.mp4",
  companion: "06-one-companion-idle.mp4",
  station: "07-one-station-idle.mp4",
  studio: "08-one-studio-idle.mp4",
  fuel: "09-one-fuel-idle.mp4",
  market: "10-one-mrkt-idle.mp4",
};

/**
 * NO PRODUCT LIVES INSIDE ANOTHER ANYMORE.
 *
 * Until 2026-08-09 Trainer and Companion were folded into a single `move`
 * container, on the reasoning that they were expressions of one movement
 * platform. That was reversed: they are now standalone catalog entries with
 * their own pages, and Move no longer exists. Their Feature-Map copy — once
 * held here as CONTAINED_DETAIL — now lives directly in their ECO_PRODUCTS
 * entries. Nothing is contained, so the page's `contains` machinery below
 * simply always resolves to an empty list; it is kept so the component contract
 * is unchanged and a future container needs no plumbing.
 */
export const CONTAINED: Record<string, string[]> = {};

/**
 * Where each hero-film brief sends the visitor. Keys are the slug the hero
 * already builds from the product label (lowercased, spaces to hyphens).
 */
export const HERO_TO_PAGE: Record<string, string> = {
  loops: "loops",
  core: "core",
  connect: "connect",
  "asset-management": "asset-management",
  academy: "academy",
  // Trainer and Companion are their own pages now, not anchors within Move.
  trainer: "trainer",
  companion: "companion",
  station: "station",
  studio: "studio",
  fuel: "fuel",
  mrkt: "market",        // film says MRKT, ecosystem says market
};

/**
 * WHICH SCENE OF THE FILM SHOWS THIS PRODUCT.
 *
 * The inverse of HERO_TO_PAGE, so a product page can offer "Back to the gym"
 * even to someone who arrived from the ecosystem and has never seen the film.
 * Trainer and Companion each map to their own scene now.
 */
export const SCENE_FOR: Record<string, string> = {
  loops: "check-in",
  core: "command-asset",
  connect: "connect",
  "asset-management": "command-asset",
  academy: "academy",
  trainer: "trainer",
  companion: "companion",
  studio: "studio",
  station: "station",
  market: "mrkt",
  fuel: "fuel",
};

export type ProductPage = ProductHud & {
  /** full path to the ambient clip, or null if the product has no plate */
  ambient: string | null;
  tone: "pro" | "one";
  /** products expressed THROUGH this one, with the film's own brief copy */
  /** the film stop that shows this product, for "Back to the gym" */
  scene: string;
  contains: { product: string; anchor: string; brief: Brief; detail?: { positioning: string; body: string; points: [string, string][] } }[];
};

export const productPage = (id: string): ProductPage | null => {
  const p = ECO_PRODUCTS.find((x) => x.id === id);
  if (!p) return null;
  const clip = AMBIENT[id];
  const contains = (CONTAINED[id] ?? [])
    .map((name) => ({
      product: name,
      anchor: name.toLowerCase(),
      brief: briefFor(name),
    }))
    .filter((c) => Boolean(c.brief)) as ProductPage["contains"];
  return {
    ...p,
    ambient: clip ? `/media/hero-film/1080/${clip}` : null,
    tone: p.suite === "Lumin Pro" ? "pro" : "one",
    scene: SCENE_FOR[id] ?? "check-in",
    contains,
  };
};

export const allProductIds = () => ECO_PRODUCTS.map((p) => p.id);
