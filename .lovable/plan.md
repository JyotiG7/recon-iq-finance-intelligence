## 1. Sitemap link → human Sitemap page

- **New file `src/pages/Sitemap.tsx`** — themed page (uses landing nav + footer styling) listing all public destinations grouped by section:
  - **Marketing**: Home (`/`), Features (`/features`)
  - **Account**: Sign in / Sign up (`/auth`), Book a demo (modal trigger)
  - **Resources**: XML sitemap for crawlers (`/sitemap.xml`, opens new tab), `robots.txt`, `llms.txt`
  - Each item rendered as a card with title, one-line description, and arrow icon.
- **Route**: add `<Route path="/sitemap" element={<Sitemap />} />` in `src/App.tsx` (public, outside `RequireAuth`).
- **Footer link in `src/pages/Landing.tsx`**: change `<a href="/sitemap.xml">Sitemap</a>` → `<Link to="/sitemap">Sitemap</Link>`.
- **Add `/sitemap` to `public/sitemap.xml`** so the new page is itself indexable.
- The raw `/sitemap.xml` continues to be served from `public/` for crawlers (and remains referenced from `robots.txt`).

## 2. Color scheme — full system swap to LumenMind palette

Adopt LumenMind's indigo-primary / emerald-secondary / amber-accent system as the new shared design language, while keeping ReconIQ's extended token vocabulary (`--surface-1/2/3`, `--accent-ai`, `--gradient-ai`, `--heat-*`, `--delta-*`, `.bg-grid`, `.gradient-ai`, `.text-gradient-ai`, etc.) so none of the 30+ consuming files break.

### `src/index.css` rewrite

Replace `:root` and `.dark` blocks. Key tokens (HSL):

**Light (`:root`)**
```
--background: 240 20% 99%;     --foreground: 220 25% 14%;
--surface-1: 0 0% 100%;        --surface-2: 240 20% 97%;   --surface-3: 240 16% 94%;
--card / --popover: 0 0% 100%; --muted: 240 10% 96%;       --muted-foreground: 220 10% 46%;
--primary: 239 84% 67%;        --primary-foreground: 0 0% 100%;  --primary-glow: 239 84% 78%;
--secondary: 160 84% 39%;      --secondary-foreground: 0 0% 100%;
--accent: 38 92% 50%;          --accent-foreground: 0 0% 100%;
--accent-ai: 239 84% 67%;      --accent-ai-glow: 258 90% 70%;       /* indigo→violet */
--success: 160 84% 39%;        --warning: 38 92% 50%;     --danger/destructive: 0 84% 60%;
--border / --input: 220 13% 91%;  --ring: 239 84% 67%;   --radius: 0.75rem;
--gradient-ai: linear-gradient(135deg, hsl(239 84% 67%), hsl(258 90% 70%));
--sidebar-*: indigo-on-near-white (mirrors LumenMind)
--heat-*: zero=240 10% 96%, low=160 84% 78%, mid=38 92% 64%, high=24 92% 56%, critical=0 84% 55%
--delta-up: 160 84% 39%;  --delta-down: 0 84% 60%;  --delta-neutral: 220 10% 50%;
```

**Dark (`.dark`)** — LumenMind's dark surfaces, indigo primary kept:
```
--background: 222 30% 8%;   --surface-1: 222 28% 12%;  --surface-2: 222 24% 15%;  --surface-3: 222 20% 18%;
--primary / --ring / --accent-ai: 239 84% 67%;  --secondary: 160 84% 39%;  --accent: 38 92% 50%;
--border / --input: 222 20% 20%;
```

### `tailwind.config.ts`

- Add `success` and `warning` to the `colors` map (LumenMind ships them; ReconIQ doesn't), so `bg-success` etc. work.
- `fontFamily`: keep current Inter / Inter Tight / JetBrains Mono. Headings already use `.font-display` (Inter Tight) — do **not** force Montserrat, since it'd require pulling a new Google Font and rewriting every heading. (Confirmed in answer scope: full system swap = colors + light theme; typography migration was a separate option not selected.)

### Font import in `index.css`

Unchanged — keep Inter + Inter Tight + JetBrains Mono.

### Default theme

ReconIQ currently auto-applies `.dark` via `ThemeProvider`. To match LumenMind's light feel, switch the default theme to `light` in `src/lib/stores/theme.ts` (verify file path during implementation). Users can still toggle.

## 3. Verification

- `npm run build` passes (no broken token references).
- Visit `/` — renders on near-white background with indigo CTA gradient.
- Visit `/features`, `/auth`, `/dashboard`, `/exceptions`, `/risk-heatmap` — confirm legibility, badge colors, heatmap ramp, and AI gradients still read.
- Click footer "Sitemap" → lands on `/sitemap` with grouped cards.
- `curl /sitemap.xml` still returns the XML for crawlers.

## File list

- **edit** `src/index.css` (token rewrite, both themes)
- **edit** `tailwind.config.ts` (add success/warning)
- **edit** `src/lib/stores/theme.ts` (default → light)
- **create** `src/pages/Sitemap.tsx`
- **edit** `src/App.tsx` (register `/sitemap` route)
- **edit** `src/pages/Landing.tsx` (footer link → `/sitemap`)
- **edit** `public/sitemap.xml` (add `/sitemap` entry)
