# site/

Static Vue 3 frontend for **TerrariumMarket**, deployed via
Cloudflare Pages.

## Local dev

```bash
cd site
npm install
npm run dev
```

Visit http://localhost:5173. The Vite dev server's middleware
serves the local `../registry.yaml` (rebuild it with
`npm run build-index` from the repo root) and the local
`../entries/<name>/README.md` files, so you can preview entry
changes before opening a PR.

## Production build

```bash
npm run build
```

Outputs to `dist/`. Cloudflare Pages serves this directly; no
backend server.

## Configuration

`src/config.js` carries the build-time constants:

- `REGISTRY_OWNER` / `REGISTRY_REPO` / `REGISTRY_BRANCH` — the
  GitHub repo this site reads. Change to point at a fork.
- `FRAMEWORK_OWNER` / `FRAMEWORK_REPO` — the GitHub repo of
  KohakuTerrarium.
- `FORUM_PLACES` — the repositories whose GitHub Discussions the
  forum shows. The filter, the thread addresses
  (`/forum/<key>/<number>`) and the choice in "New thread" come from
  this list.
- `GITHUB_CLIENT_ID` — OAuth App client ID for Device Flow auth.
  Required only for submit / forum-post; browsing packages and
  reading the forum work without it.
  Create the OAuth App under your GitHub org with "Device Flow"
  enabled; paste the client ID here. No client secret is needed.
- `TAG_COLOR` — map from package tag → gem-chip color class.

## Forum

`src/stores/forum.js` shows the Discussions of every repository in
`FORUM_PLACES` as one list, newest activity first.

- **Reading** uses GitHub's REST API, which answers without a
  sign-in: 60 requests an hour for one network address, 5000 for a
  signed-in user. The list costs one request per repository (and one
  more for each further 100 discussions), a thread one or two. A
  visitor's browser uses an answer again for five minutes, and shows
  the last one (up to a day old, and marked so) when GitHub does not
  answer.
- **Writing** and the upvotes use the GraphQL API, which refuses
  every request without a sign-in.

## Design system

The visual identity is a port of the KohakuTerrarium framework
frontend. Two files carry the bulk of it:

- `uno.config.js` — same gem palette (`iolite`, `taaffeite`,
  `aquamarine`, `amber`, `sage`, `coral`) + `warm-{50…950}`
  surface scale. Update both files together if the framework's
  palette changes.
- `src/style.css` — CSS variables for surfaces, Element Plus
  overrides for dark mode, markdown-body styling.

## File layout

```
site/
├── index.html                  ← Vite entry, dark-mode flash guard
├── vite.config.js              ← Vite config + dev-only local middleware
├── uno.config.js               ← UnoCSS palette + shortcuts
├── package.json
├── public/favicon.svg
└── src/
    ├── main.js
    ├── App.vue
    ├── router.js
    ├── style.css
    ├── config.js
    ├── components/
    │   ├── AppHeader.vue
    │   ├── AppFooter.vue
    │   ├── ForumNotice.vue       ← what could not be read, and why
    │   ├── LoginModal.vue        ← Device Flow modal
    │   ├── MarkdownRenderer.vue  ← marked + DOMPurify
    │   ├── PackageCard.vue
    │   ├── TagBadge.vue
    │   └── ThreadComment.vue     ← a comment with its replies
    ├── pages/
    │   ├── Browse.vue
    │   ├── PackageDetail.vue
    │   ├── Submit.vue
    │   ├── Forum.vue
    │   ├── ForumThread.vue
    │   ├── Account.vue
    │   └── About.vue
    ├── stores/
    │   ├── registry.js           ← fetch + cache + fuse search
    │   ├── auth.js               ← GitHub Device Flow
    │   ├── forum.js              ← Discussions of all FORUM_PLACES
    │   └── theme.js              ← light / dark toggle
    └── utils/
        ├── discussions.js        ← REST answers → threads + comments
        ├── github.js             ← REST reads: pages, cache, limits
        └── yamlBuilder.js        ← form → entry.yaml + web-editor URL
```
