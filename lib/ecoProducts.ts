/**
 * The eleven ecosystem product briefs — the single source of truth for node
 * copy, shared by the /connect-hud prototype and the live ecosystem section.
 *
 * ── THE RULE THIS FILE EXISTS TO PROTECT ─────────────────────────────────
 * Each node opens ITS OWN brief. There is no product rail, tab strip, chip
 * selector or carousel inside an opened HUD, and there must never be one:
 * that mistake is what turned eleven cinematic node briefs into one combined
 * product directory. To see another product you return to the ecosystem and
 * pick another node. Data for all eleven lives here; only the selected one is
 * ever on screen.
 *
 * `position` is a percentage of the VIDEO FRAME, not of the page — the caller
 * maps it through the video's object-fit: cover rect.
 */

export type ProductHud = {
  id: string;
  label: string;
  suite: "Lumin Pro" | "Lumin One";
  accent: "blue" | "violet";
  position: { left: string; top: string };
  headline: string;
  brief: string;
  proofSignals: [string, string][];
  capabilities: { label: string; detail: string }[];
  intelligenceTitle: string;
  signalRows: [string, string][];
  footer: string[];
  /**
   * TRUE when some of this entry's copy is NOT yet approved. Trainer and
   * Companion were split out of the old `move` container (a product decision
   * taken 2026-08-07, reversed here): their headline, brief and capabilities
   * come from their real Feature-Map copy, but the HUD-only fields —
   * proofSignals, intelligenceTitle, signalRows, footer — had no source and are
   * scaffolded from Move's, to be replaced by approved copy. Grep this flag
   * before treating an entry as final.
   */
  draft?: boolean;
};

export const ECO_PRODUCTS: ProductHud[] =
 [
  // Command Center removed 2026-08-09 — dropped from the film's check-in scene
  // and from the catalog. Its /products/command-center page goes with it.
  {
    id: "academy",
    label: "Academy",
    suite: "Lumin Pro",
    accent: "blue",
    position: { left: "24.43%", top: "35.46%" },
    headline: "Turn every SOP into training your team can actually finish.",
    brief:
      "Academy transforms documents, manuals, and procedures into structured courses with modules, quizzes, AI-narrated videos, and completion tracking.",
    proofSignals: [
      ["Course Build", "Generated in minutes"],
      ["Knowledge Check", "Quizzes built in"],
      ["Team Readiness", "Progress visible"],
    ],
    capabilities: [
      { label: "Document Ingestion", detail: "Upload an SOP, manual, or process doc and turn it into a structured learning path." },
      { label: "AI Course Generation", detail: "Modules, lesson structure, slide content, and quizzes are created from the source material." },
      { label: "Narrated Video Modules", detail: "AI-narrated explainers give teams a more engaging path than another static PDF." },
      { label: "Pass/Fail Gates", detail: "Auto-generated checks verify whether the material actually landed." },
      { label: "Completion Tracking", detail: "Operators see individual and org-wide progress from one shared system." },
      { label: "Shared Lumin Login", detail: "Training lives inside the same operating layer instead of becoming another silo." },
    ],
    intelligenceTitle: "Training becomes structured, measurable, and repeatable.",
    signalRows: [
      ["Source Upload", "SOPs and documents become course material"],
      ["Module Builder", "Lessons, quizzes, and videos assemble automatically"],
      ["Verification", "Pass/fail gates confirm operational knowledge"],
      ["Progress View", "Managers see who is ready and who needs support"],
    ],
    footer: ["SOP ingestion", "AI course builder", "Quiz gates", "Completion tracking"],
  },
  {
    id: "asset-management",
    label: "Asset Management",
    suite: "Lumin Pro",
    accent: "blue",
    position: { left: "14.79%", top: "47.87%" },
    headline: "Know what you own, where it is, and what needs attention.",
    brief:
      "Asset Management creates a live operating record for the equipment, spaces, and facility assets that keep the business running.",
    proofSignals: [
      ["Asset Record", "Always current"],
      ["Service Status", "Visible instantly"],
      ["Facility Control", "No blind spots"],
    ],
    capabilities: [
      { label: "Equipment Inventory", detail: "Track facility assets, equipment, locations, and ownership context in one place." },
      { label: "Maintenance Status", detail: "See what is healthy, what needs service, and what is drifting toward downtime." },
      { label: "Service History", detail: "Keep maintenance records attached to the asset instead of buried in disconnected notes." },
      { label: "Location Awareness", detail: "Understand where every operational asset lives across rooms, facilities, or locations." },
      { label: "Operator Context", detail: "Facility decisions connect to the broader Lumin Pro operating layer." },
      { label: "Downtime Prevention", detail: "Teams can act before neglected assets turn into member-facing problems." },
    ],
    intelligenceTitle: "The physical business becomes part of the operating system.",
    signalRows: [
      ["Inventory", "Equipment and facility assets mapped into a live record"],
      ["Condition", "Status and service needs surfaced clearly"],
      ["Ownership", "Every asset has location and accountability context"],
      ["Readiness", "Operators spot maintenance risk before it hurts the experience"],
    ],
    footer: ["Asset inventory", "Service status", "Facility context", "Maintenance history"],
  },
  {
    id: "connect",
    label: "Connect",
    suite: "Lumin Pro",
    accent: "blue",
    position: { left: "32.14%", top: "47.87%" },
    headline: "Turn every conversation into a clearer path to conversion.",
    brief:
      "Connect is the fitness CRM built for high-velocity sales teams. It unifies prospect data, calls, texts, workflows, pipeline visibility, and AI-supported coaching so every rep knows who to contact, what to say, and what moves the deal forward.",
    proofSignals: [
      ["Speed to Lead", "Routed instantly"],
      ["Cadence Control", "Every step orchestrated"],
      ["Conversion Intelligence", "Coach what closes"],
    ],
    capabilities: [
      { label: "Unified Prospect Command", detail: "Every lead, owner, conversation, stage, and next step held in one sales operating layer." },
      { label: "Contextual Calling + Texting", detail: "Reps call and text from the platform with history, scripts, and outcomes attached." },
      { label: "Cadence Orchestration", detail: "Follow-up becomes a governed sequence of tasks, timing, scripts, and conversion stages." },
      { label: "Live Pipeline Intelligence", detail: "Managers see movement, stalls, rep activity, and close opportunities as they happen." },
      { label: "AI Conversion Review", detail: "Recent calls and texts are analyzed for language, timing, risk, and behaviors that convert." },
      { label: "Sales Team Command", detail: "Coach from real communication data instead of chasing updates or waiting for reports." },
    ],
    intelligenceTitle: "The sales floor becomes visible, coachable, and repeatable.",
    signalRows: [
      ["Source Sync", "Prospects and member context pulled from the system of record"],
      ["Next Best Step", "Owner, action, timing, and talk track surfaced in one view"],
      ["Rep Performance", "Calls, texts, workflow adherence, and response quality"],
      ["Conversion Signal", "Patterns that reveal what is actually moving the pipeline"],
    ],
    footer: ["Prospect sync", "Call + text cadences", "AI-reviewed conversations", "Manager-level visibility"],
  },
  {
    id: "loops",
    label: "Loops",
    suite: "Lumin Pro",
    accent: "blue",
    position: { left: "24.43%", top: "62.87%" },
    headline: "Your members already have the app. It is their wallet.",
    brief:
      "Loops turns referral, engagement, and member activation into wallet-first growth. No app download. No account creation. A branded pass lives where members already look.",
    proofSignals: [
      ["Activation", "Scan and save"],
      ["Reach", "Lock-screen native"],
      ["Referral Flow", "Tracked automatically"],
    ],
    capabilities: [
      { label: "Wallet Pass Activation", detail: "Members save a branded Apple or Google Wallet pass the moment they scan a QR code." },
      { label: "Lock-Screen Messaging", detail: "Push notifications arrive where members actually see them, without another app." },
      { label: "One-Tap Guest Passes", detail: "Members can share guest access with less friction and automatic referral tracking." },
      { label: "Walk-In Capture", detail: "AirDrop and QR-based capture help convert real-world interest into usable lead flow." },
      { label: "Browser Check-In", detail: "Front-desk scanning works without adding hardware complexity." },
      { label: "System Integration", detail: "Referral and engagement data connects back to member management systems." },
    ],
    intelligenceTitle: "Member advocacy becomes a measurable growth loop.",
    signalRows: [
      ["Pass Creation", "Member scans once and saves the branded pass"],
      ["Engagement", "Messages reach the lock screen without app friction"],
      ["Sharing", "Guest passes move through native phone behavior"],
      ["Attribution", "Referral activity ties back to member and lead outcomes"],
    ],
    footer: ["Wallet passes", "Lock-screen push", "Guest pass sharing", "Referral tracking"],
  },
  {
    id: "core",
    label: "Core",
    suite: "Lumin Pro",
    accent: "blue",
    position: { left: "38.65%", top: "68.70%" },
    headline: "The system that runs your gym. Finally intelligent.",
    brief:
      "Core is the AI-infused member management foundation for memberships, billing, scheduling, operations, and the shared data layer every other Lumin Pro product connects to.",
    proofSignals: [
      ["Foundation", "One operating record"],
      ["AI Layer", "Attention surfaced"],
      ["System Fit", "Connects without chaos"],
    ],
    capabilities: [
      { label: "Member Management", detail: "Memberships, billing, scheduling, and daily operations live in the operational backbone." },
      { label: "AI-Infused Operations", detail: "The system surfaces what needs attention before it becomes a member-facing problem." },
      { label: "Shared Data Layer", detail: "Every other Lumin Pro product can plug into the same operating foundation." },
      { label: "Existing System Connection", detail: "Core is designed around connection rather than forcing every operator into a risky rebuild." },
      { label: "Business Continuity", detail: "Operational context stays intact as more products activate." },
      { label: "Intelligent Backbone", detail: "The business gains a smarter foundation for sales, service, retention, and team operations." },
    ],
    intelligenceTitle: "The operational backbone becomes connected and aware.",
    signalRows: [
      ["Member Record", "Membership, billing, scheduling, and operations connected"],
      ["Business Signals", "Important attention points surfaced in context"],
      ["Data Layer", "Pro products share the same foundation"],
      ["Growth Path", "Start with one product and expand without rebuilding"],
    ],
    footer: ["Member management", "Billing + scheduling", "AI-infused operations", "Shared data foundation"],
  },
  {
    // TRAINER — split out of the former `move` container, in Move's node slot.
    // headline / brief / capabilities are Trainer's real Feature-Map copy
    // (Lumin_Trainer_Product_Feature_Map.pdf, via the old CONTAINED_DETAIL).
    // The HUD-only fields below have no Feature-Map source and are scaffolded
    // from Move's — see `draft`.
    id: "trainer",
    label: "Trainer",
    suite: "Lumin One",
    accent: "violet",
    position: { left: "59.38%", top: "31.20%" },
    headline: "Coach smarter. Retain longer.",
    brief:
      "Trainer is the coaching command center for personal training teams — client management, AI-assisted programming, workout delivery, messaging, progress tracking, and performance visibility in one connected platform.",
    proofSignals: [
      ["Programming", "AI-assisted, coach-owned"],
      ["Retention", "Progress stays visible"],
      ["Coach Control", "Human-led"],
    ],
    capabilities: [
      { label: "AI-Assisted Programming", detail: "Saves backend programming time while keeping the trainer in control." },
      { label: "Client Management", detail: "Helps trainers manage more clients without losing personalization." },
      { label: "Progress & Accountability", detail: "Makes progress visible and flags issues before they become churn." },
      { label: "Communication & Feedback", detail: "Keeps coaching connected between sessions and improves service quality." },
      { label: "Business Visibility", detail: "Gives owners and managers a clearer view of the coaching business." },
    ],
    intelligenceTitle: "Coaching becomes visible, connected, and easier to scale.",
    signalRows: [
      ["Prescription", "Programs generated around each client's goals and constraints"],
      ["Delivery", "Workouts, messaging, and feedback reach the client between sessions"],
      ["Logging", "Actual work completed informs what comes next"],
      ["Human Ceiling", "AI raises the floor while the coach sets the ceiling"],
    ],
    footer: ["Personal training", "Client management", "Programming", "Retention"],
    draft: true,
  },
  {
    // COMPANION — split out of the former `move` container. headline / brief /
    // capabilities are Companion's real Feature-Map copy
    // (Lumin_Companion_Product_Feature_Map.pdf, via the old CONTAINED_DETAIL).
    // position is the mirror of Connect's inner Pro slot — VERIFY in the
    // ecosystem view that it does not collide with another One node. HUD-only
    // fields are scaffolded — see `draft`.
    id: "companion",
    label: "Companion",
    suite: "Lumin One",
    accent: "violet",
    position: { left: "67.86%", top: "47.87%" },
    headline: "Make every machine smarter.",
    brief:
      "Companion is Lumin's smart sensor system for gym machines. It attaches to traditional machine-based equipment and captures the data that usually gets lost — force, speed, reps, range of motion, and performance quality.",
    proofSignals: [
      ["Any Machine", "No replacement needed"],
      ["Real Data", "Force, speed, reps, ROM"],
      ["Member Feedback", "How they moved, not just what"],
    ],
    capabilities: [
      { label: "Smart Equipment Sensor", detail: "Turns existing machines into intelligent training tools without a full equipment replacement." },
      { label: "Machine-Based Performance Tracking", detail: "Captures meaningful strength data that traditional machines do not provide." },
      { label: "Member Feedback Loop", detail: "Helps members understand not just what they lifted, but how they moved." },
      { label: "Trainer Visibility", detail: "Gives coaches more objective insight between sessions and over time." },
      { label: "App + Integration Layer", detail: "Lets operators add Lumin intelligence without forcing a separate member journey." },
    ],
    intelligenceTitle: "Existing equipment becomes a source of real performance data.",
    signalRows: [
      ["Capture", "Force, speed, reps, and range of motion from standard machines"],
      ["Feedback", "Members see how well they moved, not only how much they lifted"],
      ["Visibility", "Trainers gain objective insight between sessions"],
      ["Integration", "Machine intelligence rolls up into the same Lumin layer"],
    ],
    footer: ["Smart sensors", "Machine tracking", "Member feedback", "No replacement"],
    draft: true,
  },
  {
    id: "studio",
    label: "Studio",
    suite: "Lumin One",
    accent: "violet",
    position: { left: "75.05%", top: "35.74%" },
    headline: "A connected class experience, personalized to the room.",
    brief:
      "Studio brings the Lumin One experience into group and class environments so programming, display, coaching context, and member participation feel connected.",
    proofSignals: [
      ["Class Flow", "Room synchronized"],
      ["Member Context", "Personalized inside group"],
      ["Coach Support", "More control on floor"],
    ],
    capabilities: [
      { label: "Connected Class Environment", detail: "The room, programming, display, and member experience work as one coordinated system." },
      { label: "Centralized Programming", detail: "Operators can maintain programming standards while still adapting to the people in class." },
      { label: "Live Kiosk Display", detail: "Timers, demos, and class flow become visible without pulling coaches out of the session." },
      { label: "Per-Member Customization", detail: "Group training can still respect individual goals, ability, and history." },
      { label: "Coach-Led Experience", detail: "Technology supports the coach instead of taking over the room." },
      { label: "Member Memory", detail: "Class participation can connect back to the broader member experience." },
    ],
    intelligenceTitle: "Group training feels coordinated, personal, and alive.",
    signalRows: [
      ["Class Plan", "Programming and timing structured before the session"],
      ["Room Display", "Members and coaches share the same visual flow"],
      ["Personalization", "Individual context stays present inside a group format"],
      ["Experience Loop", "Class activity informs the member journey"],
    ],
    footer: ["Class display", "Group personalization", "Coach support", "Connected programming"],
  },
  {
    id: "station",
    label: "Station",
    suite: "Lumin One",
    accent: "violet",
    position: { left: "84.74%", top: "47.78%" },
    headline: "Turn any TV into an intelligent training unit.",
    brief:
      "Station uses the Lumin Dock to make a screen intelligent: movement tracking, rep counting, form feedback, and interactive AI-coached workouts powered by Move.",
    proofSignals: [
      ["Hardware Layer", "Dock-powered"],
      ["Live Feedback", "Movement-aware"],
      ["Screen Utility", "Any TV upgraded"],
    ],
    capabilities: [
      { label: "Lumin Dock", detail: "Turns an ordinary TV into an AI training unit without a dedicated single-purpose machine." },
      { label: "Movement Tracking", detail: "Station tracks motion so the experience can respond to what the member is doing." },
      { label: "Rep Counting", detail: "The system helps count work in real time and maintain session structure." },
      { label: "Form Feedback", detail: "Members receive live guidance that makes the screen more than passive media." },
      { label: "AI-Coached Workouts", detail: "Interactive workouts are powered by the Move engine and adapted to the member." },
      { label: "Floor Sensor Extension", detail: "Station can also express on selectorized equipment through supported sensors." },
    ],
    intelligenceTitle: "The screen becomes an active coaching surface.",
    signalRows: [
      ["Input", "Movement and session behavior are detected"],
      ["Guidance", "AI coaching responds in real time"],
      ["Output", "Rep counts, demos, and feedback become visible"],
      ["Continuity", "Station activity connects back to Move"],
    ],
    footer: ["Lumin Dock", "Rep counting", "Form feedback", "AI workouts"],
  },
  {
    id: "market",
    label: "MRKT",
    suite: "Lumin One",
    accent: "violet",
    position: { left: "75.10%", top: "62.96%" },
    headline: "A marketplace for everything that supports the work.",
    brief:
      "MRKT is the connected marketplace for supplemental wellness: supplements, TRT, HRT, peptides, and related categories that support member progress and operator revenue.",
    proofSignals: [
      ["Wellness Surface", "Curated offers"],
      ["Member Context", "Connected to goals"],
      ["Revenue Path", "New channel opened"],
    ],
    capabilities: [
      { label: "Curated Wellness Marketplace", detail: "A premium surface for supplements and broader supplemental wellness categories." },
      { label: "Training Context", detail: "Offers can align with how the member trains, fuels, and progresses." },
      { label: "Operator Revenue Surface", detail: "The member experience creates a new path for relevant wellness revenue." },
      { label: "Member Journey Fit", detail: "Shopping sits inside the same Lumin One world rather than feeling bolted on." },
      { label: "Category Expansion", detail: "The platform can support adjacent wellness categories as the business grows." },
      { label: "Connected Experience", detail: "MRKT is designed to reflect the member's broader training and nutrition context." },
    ],
    intelligenceTitle: "Supplemental wellness becomes part of the connected member journey.",
    signalRows: [
      ["Context", "Member activity informs what feels relevant"],
      ["Offer Surface", "Curated products live inside the experience"],
      ["Conversion", "Operators gain a connected wellness revenue channel"],
      ["Continuity", "Marketplace behavior can inform the broader profile"],
    ],
    footer: ["Supplements", "TRT + HRT", "Peptides", "Wellness marketplace"],
  },
  {
    id: "fuel",
    label: "Fuel",
    suite: "Lumin One",
    accent: "violet",
    position: { left: "60.78%", top: "68.70%" },
    headline: "Nutrition coaching, with a real dietitian built in.",
    brief:
      "Fuel prescribes nutrition the way Move prescribes training: personalized, adaptive, familiar to track, and supported by registered dietitian coaching.",
    proofSignals: [
      ["Nutrition Plan", "Personalized"],
      ["Human Support", "RD-backed"],
      ["Training Context", "Connected"],
    ],
    capabilities: [
      { label: "Personalized Nutrition Prescription", detail: "Nutrition guidance adapts around the member's goals, profile, and training context." },
      { label: "Registered Dietitian Coaching", detail: "Real human RD support is built into the platform, not bolted on later." },
      { label: "Familiar Tracking", detail: "Members get a tracker experience they understand without losing expert guidance." },
      { label: "Move Connection", detail: "Fuel connects to training data so nutrition does not live in a separate silo." },
      { label: "Adaptive Guidance", detail: "The system can evolve as the member logs behavior and progress." },
      { label: "One Member Profile", detail: "Nutrition, movement, and the broader member experience stay connected." },
    ],
    intelligenceTitle: "Nutrition becomes part of the same adaptive coaching system.",
    signalRows: [
      ["Profile", "Goals, training, and nutrition context connect"],
      ["Prescription", "A personalized plan gives the member direction"],
      ["Coaching", "Registered dietitian support adds human accountability"],
      ["Progress", "Tracking informs the next recommendation"],
    ],
    footer: ["Nutrition prescription", "RD coaching", "Food tracking", "Move-connected"],
  },
];

export const ECO_PRODUCT_MAP = new Map(ECO_PRODUCTS.map((p) => [p.id, p]));
