# OptiSky website

Marketing site for **OptiSky, LLC** — aircraft acquisition and sales, aircraft management, and aviation insurance support through OptiSurance. Built and maintained by HaveAnApp.

**This site is where customers are.** HangarBook is OptiSky's internal system, for staff only. Anything a customer sees or fills in belongs here; deciding what is accepted, and everything that comes back, belongs in HangarBook. Two forms cross that line: [quote requests](#quote-requests) and [pilot histories](#pilot-histories).

It is a static site: plain HTML, CSS, and small scripts, with no backend or database of its own. The one part not written here is the pilot history form, which is built from HangarBook. The only outside script is HaveAnApp Pulse, which counts page views anonymously with no cookies (allowed in the CSP in `vercel.json`). It also records a few actions so we can see what brings in calls: `quote_click` and `call_click` (each with the section it came from), `service_click`, `copy_number`, `save_contact`, and `outbound_click` for the Controller.com listings.

## Structure

```
public/                 Everything that is deployed
  index.html            The home page
  request-insurance-quote.html, quote.js   The insurance quote request
  pilot-history.html    The page around the pilot history form
  pilot-form.js, pilot-form.css   That form, built from HangarBook; do not edit here
  styles.css            All styles (tokens at the top)
  script.js             Mobile menu, header state, desktop contact behaviour, service toggles, dimension lines, Pulse events, footer year
  404.html              Branded not-found page
  assets/               App icons, photographs, self-hosted fonts (OFL)
  optisky.vcf           "Save contact" card
  og-image.jpg, favicon.svg, *.png, site.webmanifest, robots.txt
scripts/
  check.mjs             Static integrity checks (also the Vercel build step)
  serve.mjs             Local server that mirrors vercel.json headers
  render-brand-images.mjs  Regenerates the app icons and the social image
tests/                  Playwright tests (desktop + iPhone); the form tests answer for HangarBook
vercel.json             Output dir, clean URLs, the forward to HangarBook, security and cache headers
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

## Quote requests

`/request-insurance-quote` asks for the state the aircraft is based in and the type of insurance, checks those with HangarBook, and only then asks for a name and the aircraft. HangarBook makes every decision: whether requests are open, which types of insurance and states are accepted, and whether what arrives is complete. Nothing about eligibility is written in this repository, and nothing should be.

- **Opening it.** An admin opens requests in HangarBook, Settings, Quote requests and licensed states, once OptiSky has verified the states. No deployment is needed here: the page starts taking requests. Closed, or with HangarBook unreachable, it gives the phone number and what to have ready.
- **Trying it.** The same settings screen has a practice link. It works while requests are closed, and what it sends is marked as practice.
- **When it opens for good**, remove the `noindex` line from `request-insurance-quote.html`.
- The page has no Pulse script, because people type their details into it.
- HangarBook accepts browsers only from the addresses in its `PUBLIC_SITE_ORIGINS` (by default `https://optisky.vercel.app`), so the form does not work on preview deployments. Add the custom domain there when there is one.
- The wording about coverage, and the line about where details are kept, need OptiSky's approval before opening.

## Pilot histories

`/pilot-history` is the seven-step form a pilot fills in for an insurance application. Nobody finds it by browsing: staff make a link in HangarBook, from a contact or a quote request, and the link's secret is after the `#`, so it is in no log. Without a working link the page opens nothing.

- **How it reaches HangarBook.** `vercel.json` forwards the form's five requests (`/api/pilot-form/open`, `confirm`, `save`, `sign`, `pdf`) to HangarBook. To the browser it is all this site, so the cookie that lets a pilot back in stays out of reach of scripts. Nothing is kept here.
- **Changing the form.** Its source is in HangarBook (`src/pilot`, `src/lib/pilot-history.ts`), because the server checks the same rules and prints the same words. From the HangarBook repository run `npm run pilot-form -- --outDir ../OPTISKY/public`, then commit `pilot-form.js` and `pilot-form.css`. The page around it is edited here.
- **Order of release.** A change to the fields or wording goes out in HangarBook first, then here. In between, HangarBook sees that this page shows an earlier version and asks pilots to try again shortly, so nobody signs words other than the ones on the PDF.
- **Previews** forward to the production HangarBook. A link made on a HangarBook preview opens the live page here and will not work.
- The page has no Pulse script and its own stricter security policy, because people type a date of birth and a license number into it.

To run both together, start HangarBook locally, then `HANGARBOOK_URL=http://localhost:<port> npm run serve`. HangarBook's `npm run e2e:website` walks a customer through both.

## Content sources

Service copy uses only claims from the client's supplied package or OptiSky's own published material (the older optisky.com pages and its Controller.com listings). Before adding any of the following, get owner confirmation:

- Aircraft appraisals and financing (listed on the older optisky.com, not in the supplied package)
- Insurance carrier names, coverage classes, excess-liability programs, or agent licensing statements
- Team names, titles, bios, or prior employers
- Founding year or transaction history
- A street address or email address

## Design

Two materials carry the page; everything else is type, rules and space.

- **One photograph**: the client's jet on the ramp at dusk. The headline stands in its sky and the copy on its ramp, with the jet left clear between them. The far left of the same frame, hills and runway lights, closes the page behind the footer.
- **Elevations**: aircraft side views in a single line weight, solid glass and the gold stripe. In the aircraft section four of them stand on one ground line at one scale (`--ft` is one foot), each with its published length on a dimension line. They are reference drawings, not inventory; the section says so.

The palette and type are shared with HangarBook, the app: navy `#0B2D4A`, ink `#071626` (the photograph's shadow), slate `#5B6770`, gold `#C9A96B`, ivory `#F7F7F5`, and Montserrat. Gold is for the stripe, the one main action and small marks. Corners are 4px. There are no shadows on cards because there are no cards.

The logo is OptiSky's own: the supplied wing and lettering, set on one line without the tagline and divider, which cannot be read at header size. It is the `#logo` group in every page, part of the page rather than an image file, so no browser can keep an old one. The app icon is the wing on `#071C33`. HangarBook has a different mark, a hangar, drawn in the same faceted gold; the two are never swapped.

Only the font is cached long-term. Images are checked for a newer version on every visit.

Motion is one thing: the dimension lines draw out the first time they are seen. `prefers-reduced-motion` removes it.

The elevations are HangarBook's own aircraft. To add or refresh one, run `npm run --silent artwork -- <id>` in the HangarBook repository and paste the `<symbol>` into the `art-defs` block of `index.html`. References and dimensions are in HangarBook's `docs/aircraft-artwork.md`. `npm run check` fails if a drawing is used but missing.

## Assets

- `optisky-horizontal-white.svg` and `optisky-wing.svg` are the supplied artwork. Only their `viewBox` was tightened to remove built-in padding; the vector paths are unchanged. The page's logo and the icons are made from them.
- `img/ramp-at-dusk-*` is the supplied photograph (1672 x 941), graded from royal blue to the brand navy and enlarged. `ramp-at-dusk-tall-*` is a phone crop that fades to ink above and below; `field-lights-*` is the far left of the frame. If a larger original turns up, use it.
- `npm run brand-images` (with `npm run serve` running) draws the icons from the wing and the social image from the home page's hero.
- Montserrat is self-hosted under the SIL Open Font License (licence in `public/assets/fonts/`).

## Deployment

Vercel project `optisky` (team HaveAnApp), linked to this repository. Pull requests get Preview deployments; merges to `main` deploy to Production. No environment variables are required.

### Connecting the custom domain

No canonical URL or sitemap is set yet because the production domain has not been confirmed. Once the client confirms the domain and DNS access:

1. Add the domain to the Vercel project and follow its DNS instructions.
2. Add `<link rel="canonical" href="https://<domain>/">` and absolute `og:image`/`og:url` values in `public/index.html`.
3. Add `Sitemap: https://<domain>/sitemap.xml` to `robots.txt` with a one-URL `sitemap.xml`.
