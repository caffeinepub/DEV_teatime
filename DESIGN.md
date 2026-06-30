# Design Brief

## Direction

Steeping Warmth — a cozy tea-ritual app that sends quick "tea time" invitations to friends by email.

## Tone

Warm, friendly, and inviting — porcelain-cream surfaces with a deep brewed-tea brown primary and soft matcha-green accent; restrained decoration serving approachability over rustic kitsch.

## Differentiation

The pairing of an elegant serif wordmark with a single always-active amber-brown "Tea time" pill button turns a mundane "send email" action into a small daily ritual.

## Color Palette

| Token      | OKLCH (light)   | OKLCH (dark)    | Role                          |
| ---------- | --------------- | --------------- | ----------------------------- |
| background | 0.97 0.012 75   | 0.16 0.014 45   | warm porcelain / dark charcoal |
| foreground | 0.22 0.03 45    | 0.93 0.012 70   | ink text                       |
| card       | 0.99 0.008 75   | 0.2 0.018 45    | raised surface                 |
| primary    | 0.42 0.09 38    | 0.72 0.1 60     | brewed-tea brown CTA           |
| accent     | 0.62 0.1 145    | 0.7 0.11 150    | matcha green active/connected  |
| muted      | 0.93 0.018 70   | 0.24 0.02 45    | secondary surfaces             |

## Typography

- Display: Fraunces — wordmark, panel headings, hero
- Body: DM Sans — UI labels, email list, body text
- Mono: Geist Mono — identity/principal strings if needed
- Scale: hero `text-5xl font-bold tracking-tight`, h2 `text-2xl font-semibold`, label `text-xs font-semibold uppercase tracking-widest`, body `text-base`

## Elevation & Depth

Cards on a slightly deeper cream page; soft warm-tinted shadows (`shadow-soft` for cards, `shadow-elevated` for the Tea time button) create gentle lift without neon glow.

## Structural Zones

| Zone    | Background         | Border        | Notes                                  |
| ------- | ------------------ | ------------- | -------------------------------------- |
| Header  | `bg-card`          | `border-b`    | wordmark left, Tea time pill right      |
| Content | `bg-background`    | —             | two side-by-side cards, generous gutter |
| Footer  | `bg-muted/40`      | `border-t`    | minimal, optional                       |

## Spacing & Rhythm

Section gaps `gap-6 md:gap-8`; card padding `p-6`; list rows `py-3` with `divide-y`; micro-spacing `gap-2` for inline label/value pairs.

## Component Patterns

- Buttons: primary = full pill `rounded-full bg-primary`, always-active; secondary = `bg-secondary` subtle
- Cards: `rounded-xl bg-card shadow-soft border`, panel headings in Fraunces
- Badges: connected = `bg-accent/15 text-accent` pill; pending = `bg-muted text-muted-foreground`

## Motion

- Entrance: cards fade-up 0.3s, staggered 80ms
- Hover: `transition-smooth`, button `gentle-pulse` on the Tea time CTA
- Decorative: `steam-rise` wisps near the wordmark glyph

## Constraints

- No editable message UI (fixed invitation text)
- No send-history/log view
- Tea time button never disabled; errors log to console only
- Friends list is plain email strings, no names

## Signature Detail

A small steaming-teacup glyph beside the Fraunces "TeaTime!" wordmark with looping `steam-rise` wisps — the only ambient animation, anchoring the ritual feeling.
