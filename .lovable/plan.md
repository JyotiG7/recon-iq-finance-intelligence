# Feature Detail Drawer

Make every feature card on `/features` open a rich side drawer instead of (or in addition to) navigating, showing screenshots, workflow steps, and the exact routes involved.

## UX

- Click on a card → opens a right-side **Sheet** (shadcn `sheet.tsx`, side="right", `sm:max-w-2xl` wide).
- Card hover state stays the same; primary action becomes "View details" (drawer). A secondary "Open" button inside the drawer navigates to the live route.
- Coming-soon items also open the drawer (no live route, just preview + roadmap note).
- Close via X, ESC, or overlay click. Deep-link support via `?feature=<slug>` query param so detail views are shareable.

## Drawer contents

Each feature gets a structured detail object:

1. **Header** — icon, title, status pill, one-line tagline.
2. **Screenshot carousel** — 1–3 images per feature. Use shadcn `carousel.tsx`. Generate placeholder screenshots with `imagegen` (one per live feature) saved to `src/assets/features/`. Coming-soon features get a single "Preview" mock with a "Coming soon" overlay.
3. **Workflow steps** — numbered vertical timeline (3–6 steps) describing how a user moves through the feature, e.g. for AI Match Engine: Upload sources → Configure rule set → Run engine → Review confidence → Approve / send to exceptions.
4. **Routes involved** — list of `/route` chips with short labels (e.g. `/upload — ingest sources`, `/engine — run matching`, `/exceptions — resolve unmatched`). Each chip is a `<Link>` that closes the drawer and navigates.
5. **Highlights** — reuse existing `highlights` chips.
6. **Footer actions** — "Open <feature>" primary button (disabled for `soon`), "Close" secondary.

## Data model changes (`src/pages/Features.tsx`)

Extend `Feature` with:

```ts
interface FeatureDetail {
  tagline: string;
  screenshots: { src: string; caption: string }[];
  workflow: { title: string; body: string }[];
  routes: { path: string; label: string }[];
}
interface Feature { /* existing */; slug: string; detail: FeatureDetail; }
```

Add `slug` (e.g. `close-dashboard`, `match-engine`) and a `detail` payload for each of the 11 features.

## File plan

- **New** `src/components/features/FeatureDetailDrawer.tsx` — Sheet-based drawer component, accepts `feature` + `open`/`onOpenChange`.
- **New** `src/assets/features/` — generated screenshots (one per live feature, ~7 images, 1280×800, `fast` model). Coming-soon items reuse a single shared "preview" graphic.
- **Edit** `src/pages/Features.tsx`:
  - Replace `Wrapper = Link` logic with a `<button>` that sets selected feature + opens drawer.
  - Add `useState` for selected feature, sync with `useSearchParams` for `?feature=slug`.
  - Render `<FeatureDetailDrawer />` once at page level.
  - Move all detail content into the GROUPS data.

## Technical details

- Drawer uses existing `@/components/ui/sheet` and `@/components/ui/carousel`.
- Route navigation from inside drawer uses `useNavigate` then `onOpenChange(false)`.
- Animations: keep existing framer-motion card entrance; drawer relies on Sheet's built-in slide.
- All colors via existing semantic tokens (`accent-ai`, `surface-1/2`, `border`, `success`, `muted-foreground`) — no new design tokens.
- Screenshots imported as ES6 image imports for Vite hashing; lazy-loaded inside the carousel (`loading="lazy"`).
- No backend or routing changes beyond the query param.
