# OptiSky website

Marketing site for **OptiSky, LLC** — aircraft acquisition and sales, aircraft management, and aviation insurance support through OptiSurance. Built and maintained by HaveAnApp.

It is a static, single-page site: plain HTML, CSS, and a small script. There is no framework, backend, database, or form handler. The only outside script is HaveAnApp Pulse, which counts page views anonymously with no cookies (allowed in the CSP in `vercel.json`). It also records a few actions so we can see what brings in calls: `call_click` (with the section it came from), `service_click`, `copy_number`, `save_contact`, and `outbound_click` for the Controller.com listings.

## Structure

```
public/                 Everything that is deployed
  index.html            The page
  styles.css            All styles (tokens at the top)
  daylight.js           Picks the light for the hour at Addison, before first paint
  script.js             Mobile menu, header state, desktop contact behaviour, service toggles, hangar doors, Pulse events, footer year
  404.html              Branded not-found page
  assets/               Logo SVGs, app icons, self-hosted fonts (OFL)
  optisky.vcf           "Save contact" card
  og-image.jpg, favicon.svg, *.png, site.webmanifest, robots.txt
scripts/
  check.mjs             Static integrity checks (also the Vercel build step)
  serve.mjs             Local server that mirrors vercel.json headers
  render-brand-images.mjs  Regenerates the app icons and the social image
tests/site.spec.js      Playwright tests (desktop + iPhone)
vercel.json             Output dir, clean URLs, security and cache headers
```

## Working locally

```sh
npm ci
npm run serve        # http://localhost:4173
npm run check        # static checks: assets, anchors, phone/listing links, CSP safety
npm test             # Playwright (starts the local server automatically)
BASE_URL=https://<deployment> npm test   # run the same tests against a deployment
```

## Verified business details

These come from the client's supplied site package and were cross-checked against OptiSky's public Controller.com listings. Change them only with client confirmation; `scripts/check.mjs` fails the build if a different number or listings URL appears.

| Detail | Value |
| --- | --- |
| Phone | (972) 848-2022 → `tel:+19728482022` |
| Location | Addison, Texas |
| Aircraft listings | https://www.controller.com/listings/for-sale/optisky/aircraft/?AccountCRMID=614910 |

## Content sources

Service copy uses only claims from the client's supplied package or OptiSky's own published material (the older optisky.com pages and its Controller.com listings). Before adding any of the following, get owner confirmation:

- Aircraft appraisals and financing (listed on the older optisky.com, not in the supplied package)
- Insurance carrier names, coverage classes, excess-liability programs, or agent licensing statements
- Team names, titles, bios, or prior employers
- Founding year or transaction history
- A street address or email address

## Design

The site shares its house style with HangarBook, the app: navy `#0B2D4A`, slate `#5B6770`, gold `#C9A96B`, ivory `#F7F7F5`; Montserrat, with B612 Mono (drawn for cockpit displays) for figures; brass buttons; and one drawn world of airfield, hangar and aircraft.

- **Airfield** (hero, aircraft section, 404): lit for the hour at Addison Airport, not the visitor's clock. `daylight.js` sets `data-light` on `<html>` to `dawn`, `day`, `dusk` or `night` before first paint; the four palettes are at the top of `styles.css`. Without the script it is dusk.
- **Hangar** (services): one hangar, three bays. For sale, being worked on, and under cover.
- **Flight line** (aircraft): four aircraft at one scale. `--ft` is one foot, and each aircraft's width is its published length times that. They are reference drawings, not inventory; the section says so.
- **Hangar doors** (contact): shut until first seen, then they open once.

Everything drawn is inline SVG with no image files, filters or blurs. Only transforms and opacity animate, and `prefers-reduced-motion` stills all of it.

The aircraft are HangarBook's own portraits. To add or refresh one, run `npm run --silent artwork -- <id>` in the HangarBook repository and paste the `<symbol>` into the `art-defs` block of `index.html`. References and dimensions are in HangarBook's `docs/aircraft-artwork.md`. Each page carries only the drawings it uses; `npm run check` fails if one is missing.

## Assets

- `optisky-horizontal-white.svg` and `optisky-wing.svg` are the supplied artwork. Only their `viewBox` was tightened to remove built-in padding; the vector paths are unchanged.
- `brand/logo.svg` and `brand/logo-light.svg` are that logo's wing and lettering at header size: same paths, set on one line without the tagline and divider, which cannot be read that small.
- `npm run brand-images` (with `npm run serve` running) draws the icons from the wing and the social image from the home page's hero.
- Montserrat and B612 Mono are self-hosted under the SIL Open Font License (licences in `public/assets/fonts/`).

## Deployment

Vercel project `optisky` (team HaveAnApp), linked to this repository. Pull requests get Preview deployments; merges to `main` deploy to Production. No environment variables are required.

### Connecting the custom domain

No canonical URL or sitemap is set yet because the production domain has not been confirmed. Once the client confirms the domain and DNS access:

1. Add the domain to the Vercel project and follow its DNS instructions.
2. Add `<link rel="canonical" href="https://<domain>/">` and absolute `og:image`/`og:url` values in `public/index.html`.
3. Add `Sitemap: https://<domain>/sitemap.xml` to `robots.txt` with a one-URL `sitemap.xml`.
