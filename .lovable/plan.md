# ReconIQ Shared Theme — HireFlow Core Framework

The shared cross-app design system. Source of truth: HireFlow Core Framework.

## Source files (already applied)

- `src/index.css` — palette tokens (light + dark), gradients, shadows, font imports
- `tailwind.config.ts` — Space Grotesk display font, semantic color map, animations

Primary: teal `hsl(172 66% 40%)`. Accent: violet `hsl(262 60% 55%)`. Radius: `0.625rem`.

## Usage rules (must follow)

1. **Never hard-code colors** in components (`text-white`, `bg-[#fff]`). Always use semantic tokens (`text-foreground`, `bg-card`, `text-primary`, `text-muted-foreground`).
2. All colors in CSS vars are **HSL triplets** (no `hsl()` wrapper, no commas).
3. Use `rounded-xl` for cards, `rounded-lg` for buttons/inputs.
4. Use `shadow-card` for resting cards and `shadow-elevated` for hover/modals.
5. Headings use `font-display` (Space Grotesk); body inherits Inter automatically.
6. Support light + dark via `.dark` class on `<html>` (managed by `ThemeProvider` + `ThemeToggle`).
7. Animations: prefer `animate-fade-in` for section enters; respect `prefers-reduced-motion`.
