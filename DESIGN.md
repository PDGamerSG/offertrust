---
name: OfferTrust
description: Every job offer, with a receipt. A registered-post counter for recruitment offers.
colors:
  counter: "#eff0f3"
  paper: "#ffffff"
  rail: "#f8f8fa"
  ink: "#16151c"
  text: "#3a3944"
  muted: "#63616d"
  line: "#dcdce3"
  line-strong: "#b5b3c0"
  stamp: "#5b2d9e"
  stamp-ink: "#4d2589"
  stamp-soft: "#d8cbef"
  stamp-tint: "#f2edfa"
  violet-band: "#4a2386"
  ok: "#1b6a3d"
  ok-bg: "#e9f4ed"
  warn: "#875000"
  warn-bg: "#fdf3e1"
  bad: "#b1251c"
  bad-bg: "#fcedeb"
  night-counter: "#111015"
  night-paper: "#1a1920"
  night-ink: "#f3f2f7"
  night-stamp: "#bba2f2"
typography:
  display:
    fontFamily: "Atkinson Hyperlegible Next, ui-sans-serif, system-ui, sans-serif"
    fontSize: "clamp(2.6rem, 5.4vw, 4.7rem)"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "-0.035em"
  page-title:
    fontFamily: "Atkinson Hyperlegible Next, ui-sans-serif, system-ui, sans-serif"
    fontSize: "1.85rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.02em"
  body:
    fontFamily: "Atkinson Hyperlegible Next, ui-sans-serif, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 400
    lineHeight: 1.55
  label:
    fontFamily: "Atkinson Hyperlegible Next, ui-sans-serif, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 700
    letterSpacing: "0.08em"
  code:
    fontFamily: "Atkinson Hyperlegible Mono, ui-monospace, Menlo, monospace"
    fontSize: "0.92em"
    fontWeight: 600
    letterSpacing: "0.06em"
rounded:
  stamp: "3px"
  sm: "4px"
  md: "6px"
  round: "50%"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "44px"
components:
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.paper}"
    rounded: "{rounded.sm}"
    padding: "8px 16px"
    height: "40px"
  button-secondary:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sm}"
    padding: "8px 16px"
  status-stamp:
    backgroundColor: "{colors.stamp-tint}"
    textColor: "{colors.stamp-ink}"
    rounded: "{rounded.stamp}"
    typography: "{typography.label}"
    padding: "2px 7px"
  panel:
    backgroundColor: "{colors.paper}"
    rounded: "{rounded.md}"
  nav-link-active:
    backgroundColor: "{colors.stamp-tint}"
    textColor: "{colors.stamp-ink}"
    rounded: "{rounded.sm}"
---

# OfferTrust design system

## Overview

OfferTrust treats a job offer like a registered postal article. It gets a code, a counterfoil receipt, a dated tracking line, and a stamp when someone checks it. The look comes from that world: white form paper on a grey post-office counter, near-black ink, violet stamp ink, hairline ruled forms, dashed perforations and round postmarks. It is flat and printed. There are no gradients and no glow, and surfaces sit one layer deep.

The workspace (`public/app.html`) is a working tool, so it stays calm and dense. The landing page (`public/index.html`) uses the same world at a larger scale: a full sample receipt, a violet verify band and a closing band printed in ink.

## Colors

### Primary

- **Ink** `#16151c` is for text, primary buttons, bars in charts and the reply-window meters. A primary action is printed in ink, not in a brand colour.
- **Stamp violet** `#5b2d9e` (night `#bba2f2`) is the colour of proof and selection: postmarks, the active nav item, focus rings, links, the caret and text selection. It is the only accent.

### Neutral

The counter `#eff0f3` is the page ground. Paper `#ffffff` is every panel. The rail `#f8f8fa` is the sidebar. Rules are `#dcdce3`, and `#b5b3c0` is used for perforations and strong rules.

### States

Ledger green `#1b6a3d` means a check passed. Speed-post amber `#875000` means caution or a deadline close by. Postal red `#b1251c` means danger only. Each state pairs with a pale ground for chips (`ok-bg`, `warn-bg`, `bad-bg`).

### Named rules

- **One accent.** Violet marks proof and selection. It never decorates.
- **Red is only for danger.** No primary or neutral action is ever red.
- **Night sorting room.** Dark mode follows the system setting. It inverts the counter and paper, keeps one paper layer, and prints primary buttons in light ink with dark text.

## Typography

Atkinson Hyperlegible Next (variable, 200–800, OFL, self-hosted) is the only text face. It was designed for legibility, which matters for readers of English as a second language. Atkinson Hyperlegible Mono is used only for data: offer codes, fingerprints, hashes, figures, timestamps and the postmark lettering. Its slashed zero and distinct 1/I/l keep codes unambiguous.

### Hierarchy

- Landing display: 800 weight, `clamp(2.6rem, 5.4vw, 4.7rem)`, line height 1, tracking -0.035em.
- Workspace page title: 1.85rem, 700 weight. Section headings: 1.05–1.15rem, 700 weight.
- Body: 15px with 1.55 line height in the workspace, and 17px on the landing page.
- Labels: 0.75rem, 700 weight, uppercase, tracking 0.08em. They are used for table heads, field captions on receipts, and status stamps. The floor is 11px.
- Figures: mono with tabular numerals.

## Layout

The workspace uses a 248px rail and a content column of up to 1320px. A page heading sits above a full-width rule. Content is ruled tables and two-column grids that collapse to one column under 660px. Under 860px the rail becomes a horizontal scrolling row. Spacing follows a 4/8/16/24/44 rhythm, with more space above a heading than below it.

The landing page is a 1200px container. The hero is two columns (copy and receipt) and becomes one column under 1020px.

## Elevation & Depth

Depth comes from rules, not from shadows. Panels have a 1px border and no shadow. Shadows appear only on objects that physically lift: the landing receipt slip, the verify form on the violet band, dialogs and the toast. Each of those uses an offset shadow with a soft blur.

## Shapes

Corners are small: 3px for stamps, 4px for buttons and fields, 6px for panels. Avatars, timeline markers and step numbers are circles. Perforations are 2px dashed rules with punched half-circle notches at each end.

## Components

### Buttons

Primary buttons are ink with white text. Secondary buttons are paper with a field-colour border. Ghost buttons are text in stamp violet. A pressed button moves down 1px. Buttons do not lift on hover.

### Status stamps

Status stamps are uppercase labels with a 1px border in currentColor on a pale ground. Examples: AWAITING REPLY, ACCEPTED, DRAFT (dashed border), HIGH RISK. Every status chip in the app uses this vocabulary.

### Postmark (signature component)

`postmark(label, date, tone)` in `public/js/core.js` draws a round double-ring date stamp in SVG. The top arc reads OFFERTRUST and the bottom arc reads RECEIPT CHECK; the middle holds the label and the date. It marks verification results (VERIFIED, EXPIRED, REVOKED, UNAPPROVED, ALTERED, NOT FOUND), scam-check results (HIGH RISK, CAUTION, LOW RISK) and offer status on the offer page. When a result renders, it lands once: it scales from 1.22 to 1 and settles at -9° over 220ms. With reduced motion it appears without animation.

### Receipt

A receipt has a header that shows the offer code in mono, a perforation, and a body of ruled two-column fields. A tracking timeline is a single vertical rule with ring markers. The latest event is filled violet on the landing slip.

### Tables and tallies

Tables are ruled: an uppercase head on a subtle ground, a strong rule below it and hairlines between rows. Counts are shown in a tally strip, a single bordered row of mono figures split by vertical rules, never as icon cards. The reply window on issued offers is a 4px bar drawn to scale over 30 days, and turns amber at 3 days or fewer.

### Navigation

The rail lists groups under ruled uppercase labels. The active item has a stamp-tint ground with violet text and icon.

## Do's and Don'ts

- Do show the record: code, fingerprint, dates and the stamp. Proof beats reassurance.
- Do use mono only for data and codes.
- Do keep one paper layer. A result inside a form panel is separated by a rule, not by another box.
- Don't use gradients, glow, glass or coloured side borders.
- Don't put a kicker or eyebrow above a heading.
- Don't use violet for decoration, or red for anything except danger.
- Don't invent proof. Sample content on the landing page is labelled as a sample.
