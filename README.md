# Scholar Visual Portfolio

A static personal portfolio that turns a Google Scholar profile into a visual research dashboard.

## Files

- `index.html` is the portfolio page.
- `styles.css` and `app.js` render the interface and visualizations.
- `data/scholar.js` is generated Scholar data consumed by the page.
- `data/portfolio.js` is manually curated non-Scholar content such as MorrDigital and public media references.
- `tools/sync-scholar.mjs` refreshes the data from the public Scholar profile.

The sync script also assigns automatic theme tags from publication and patent titles. Current themes include hinges/foldables, keyboards, magnetics, haptics, controllers, wireless/RF, security, displays/cameras, connectors/docking, materials/chassis, AI/software, and product architecture.

## Refresh Scholar Data

Run:

```powershell
node tools/sync-scholar.mjs
```

The headline counts Scholar entries with `Patent` in their venue, including both grants and applications, together as patents. All are labeled `Patent` in the searchable list. Counts represent Scholar records, not unique inventions or patent families. Citation metrics cover the entire Scholar profile.

Google Scholar may rate-limit or block automated requests. If that happens, rerun later or replace `data/scholar.js` with manually exported publication data using the same `window.SCHOLAR_DATA = ...` shape.

## Curated Portfolio Content

Set `profile.title` in `data/portfolio.js` to override the displayed role. Scholar syncs preserve this curated title.

Edit `data/portfolio.js` to update independent product work or public media/artifact links. Keep confidential employer details out of this file; use externally verifiable links and public descriptions only.

Media cards use local copies stored in `assets/media` so the portfolio still renders if a publisher CDN changes or goes offline. Keep `sourceImageUrl` as traceability for where each local image came from.

To extract public preview images from the media links, run:

```powershell
node tools/extract-media-images.mjs
```

The script reads each media URL, extracts `og:image` or Twitter preview metadata, and writes the resulting image URL back into `data/portfolio.js`. Confirm that any externally hosted image is appropriate to display on a public portfolio before publishing.

## View Locally

Open `index.html` directly in a browser. The data is loaded through a script tag, so no local web server is required.
