# Small Hours

**A working shelf of games, tools and experiments. No résumé. Just the work.**

Small Hours is a small, static project index for public GitHub work. It is deliberately
not a personal-name portfolio: the site is built around the projects and a GitHub handle,
with no bio, headshot, employment history or contact database.

**Live:** [small-hours-site.wert-coder.workers.dev](https://small-hours-site.wert-coder.workers.dev)

![Small Hours](public/media/og.jpg)

## What it does

- Shows a curated, featured shelf plus a filterable index of public projects.
- Pulls public repository metadata from the GitHub REST API at runtime, so newly pushed
  public projects appear without a redeploy.
- Keeps a checked-in fallback snapshot in `src/data/projects.json` for when GitHub is
  unavailable or rate-limited. A scheduled GitHub Action refreshes that snapshot daily.
- Never requests or lists private repositories. The browser only ever sees the public
  GitHub API response.
- Ships no analytics, cookies, trackers or third-party scripts. The only external runtime
  call is the public GitHub API.

## Stack

Plain HTML, CSS and JavaScript, bundled with [Vite](https://vite.dev). Type is self-hosted
through Fontsource. Deployed on Cloudflare Workers static assets (the current Cloudflare
Pages runtime).

## Local development

```sh
npm install
npm run dev
```

The dev server runs at `http://127.0.0.1:5173`.

## Adding or curating a project

The public GitHub account and curated project metadata live in
[`projects.config.json`](projects.config.json).

1. Add a public repository to the `curated` array for a custom title, blurb, image,
   category, tags or layout.
2. Add a repository name to `exclude` if it should not appear on the shelf.
3. Refresh the fallback snapshot:

```sh
npm run sync
```

The browser also discovers new public repositories automatically on page load. The
checked-in snapshot is what appears when GitHub cannot be reached.

### Project image

Put a screenshot in `public/media/`, then point the project's `image` field at it, for
example `"/media/my-project.jpg"`. The first image is used as the social/index preview.
For a three-phone collage, use a `gallery` array instead of a single image.

## Build and deploy

```sh
npm run build
npm run deploy
```

`npm run deploy` builds `dist/` and publishes it with Wrangler as the Cloudflare
static-assets project `small-hours-site`. Cloudflare Pages is now part of Workers, so the
project lives at `small-hours-site.wert-coder.workers.dev`.

To keep the GitHub fallback current without touching the live site, the
[`Sync public projects`](.github/workflows/sync.yml) workflow runs daily and commits
`src/data/projects.json` when the public repository list changes. The deployed page also
refreshes that data in the browser on every visit.

For automatic deploys from GitHub, add two repository secrets:

- `CLOUDFLARE_API_TOKEN` — a token with **Workers Scripts: Edit** permission
- `CLOUDFLARE_ACCOUNT_ID` — your Cloudflare account ID

The [deploy workflow](.github/workflows/deploy.yml) builds on every push to `main` and
publishes when both secrets exist. Without them it exits cleanly with a notice.

Alternatively, connect the repository in the Cloudflare dashboard for Workers Builds:

- **Build command:** `npm run build`
- **Deploy command:** `npx wrangler deploy`
- **Node version:** 20 or newer

## Privacy

- No analytics or tracking scripts.
- No cookies.
- No third-party fonts or scripts.
- GitHub API calls are made directly from the browser to `api.github.com` and only
  request the public repositories endpoint.
- Private work stays private.

## License

[MIT](LICENSE) © 2026 wert-coder
