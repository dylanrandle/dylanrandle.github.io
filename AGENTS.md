# Repository Guide

Read `README.md` for the site structure, setup, content model, and deployment
overview. This file contains contributor constraints that should guide code and
content changes.

## Core invariants

- Use Node.js 26 as specified by `.nvmrc`.
- Keep `package-lock.json` committed so local and CI builds resolve the same
  packages.
- Treat project Markdown as the canonical source for project and publication
  facts, resource links, website descriptions, and optional résumé wording. Keep
  identity, introduction, professional links, employment, education, invited
  talks, skills, and portfolio order in `src/data/profile.ts`.
- Keep `src/data/profile-schema.ts` as the reusable runtime contract for the
  canonical profile.
- Edit the appropriate project Markdown or `src/data/profile.ts` for résumé content, or
  `resume/DylanRandleResume.tex.template` for its TeX presentation, then run
  `npm run resume:generate`; do not edit `resume/DylanRandleResume.tex` or the
  published résumé PDF directly.

## Important paths

- `src/pages/`: File-based top-level and detail routes, plus `robots.txt` and
  the 404 page.
- `src/content.config.ts`: Astro collection definitions using the shared content schema.
- `src/data/profile.ts`: Authored profile data and ordered résumé selections.
- `src/data/content-schema.ts`: Shared frontmatter contract and content types.
- `src/lib/content.ts` and `src/lib/read-content.ts`: Astro collection queries and the Node Markdown reader.
- `src/config.ts`: Profile-independent routes, labels, locale, media sizing, and theme colors.
- `src/lib/site.ts`: Site identity and professional links derived directly from authored profile data.
- `src/lib/resume.ts`: Validated content lookup and résumé assembly for HTML and PDF.
- `src/lib/publications.ts`: Shared publication titles, author citations, and venue formatting.
- `src/lib/media.ts`: Asset-derived image/video metadata and dimensions.
- `src/lib/render-media.ts`: Shared responsive markup and article-media enhancement.
- `src/data/profile-schema.ts`: Runtime validation for canonical profile data.
- `src/layouts/` and `src/components/`: Shared page structure and presentation.
- `src/styles/global.css`: Site tokens, layout, responsive behavior, and
  article styling.
- `public/assets/`: Published images, videos, PDFs, and icons.
- `resume/DylanRandleResume.tex.template`: Maintained TeX layout template.
- `scripts/generate-resume.mjs`: TeX/PDF generation and freshness validation.
- `scripts/check-internal-links.mjs`: Generated-output link validation.
- `tests/e2e/` and `playwright.config.ts`: Chromium browser smoke tests and
  their local server configuration.

`dist/`, `.astro/`, `node_modules/`, dependency caches, and LaTeX auxiliary files are generated artifacts and must not be committed.

## Required validation

Before handing off changes, run:

```sh
npm run check
git diff --check
```

`npm run check` runs unit tests, Astro type-checking, résumé and formatting
checks, a production build, Playwright browser tests, and internal-link
validation. Install the managed Chromium browser once with
`npm run setup:e2e`. After changing the canonical profile, regenerate before
running the checks:

```sh
npm run resume:generate
npm run check:resume
```

## Content conventions

- Put essays and notes in `src/content/posts/`. The Blog index sorts posts
  newest first. Put projects and research in `src/content/projects/`. A nonempty
  `publications` array places the write-up in Publications. Other entries in
  that collection appear in Projects.
- Name collection files with stable, lowercase, hyphenated IDs. Each ID becomes the route slug.
- Give every article at least two headings at levels two or three (`##` or
  `###`) with unique anchors. Browser tests check that “On this page” links
  to all of them in order.
- Keep frontmatter concise and conform to `src/data/content-schema.ts`; important portfolio metadata belongs in content rather than templates.
- Use `resumeSelection.publications` and `resumeSelection.projects` in
  `src/data/profile.ts` as the single source of manual ordering for the homepage
  rows, dedicated indexes, and HTML and PDF résumés. Keep Publications before
  Projects. Preserve the listed Markdown IDs in order regardless of dates.
  On the website, append published entries outside each list after the selected
  entries, newest article first. Keep these extra entries off the résumé.
  Each selected research write-up contributes its papers in frontmatter order.
  Keep the two selections independent. Reject unknown, draft, or duplicate
  references and publication selections without papers.
- Show the article date on index cards. Use paper years in résumé citations
  and `resume.date` when a project's completion date differs from the article
  date. Use individual paper IDs for references such as `thesisPublicationId`.
- Use the first paper for each publication card. Keep card titles as authored
  and append a period to paper titles in HTML and PDF résumé citations. In
  author lists, bold only the profile author's citation, including any
  equal-contribution marker. Preserve all authors' markers and order.
- Use the top-level project `description` for personal website wording. An
  optional, nonempty `resume.description` supplies formal wording for both the
  HTML résumé and PDF; omit it to reuse the top-level description. Keep both
  versions in the project's Markdown.
- Render short research collaborator credits and inline resource links from
  structured frontmatter at the end of articles. Keep full publication citations
  on the résumé; do not duplicate the bibliography or resource URLs in prose.
- Keep all article resources in the top-level `links` array, in display order.
  Publications contain citation and author metadata, without nested `links`.
- Use `America/New_York` for authored dates unless the historical event requires otherwise.
- Prefer one broad field plus specific method/application tags. Reuse existing vocabulary.
- Group cover-image metadata as `image: { src, alt, fit? }`. Require descriptive
  `image.alt`, use root-relative `image.src` paths such as
  `/assets/images/example.webp`, and default `image.fit` to `contain`.
- Prefer optimized WebP raster images when quality remains acceptable.
- Ground publication and project claims in the linked paper, report, repository, or existing source post.
- Reuse route, label, locale, and theme values from `src/config.ts` rather than
  repeating them in components, pages, scripts, or tests.

## Responsive layout

- Use the shared layout breakpoints of 600px and 820px. Homepage rows show
  cards at 87% of the track width through 600px, two across above 600px
  through 820px, and three across above 820px. Article navigation is
  collapsible through 820px and a visible sidebar above it.
- Keep both homepage rows in `HorizontalList.astro`. When changing card sizes,
  update the matching image and video sizing rules in `src/config.ts` and
  check the breakpoint cases in `tests/e2e/media.spec.ts`.

## Image and video conventions

- Keep the full-detail asset at an unsuffixed path such as `example.webp` or
  `demo.mp4`. Name derived media with its actual pixel width, such as
  `example-480w.webp`, `example-720w.webp`, `example-960w.webp`, or `demo-960w.mp4`; the `w` makes
  explicit that the number is the pixel width. Do not use generic
  suffixes such as `-preview`.
- Preview paths and width descriptors are derived from the assets; do not define
  `previewImages`, `previewVideos`, or image dimensions in frontmatter. Generate
  480-, 720-, and 960-pixel-wide WebP variants when the source is large enough, using
  `npm run media:generate`. Never upscale; reuse an already-small optimized
  source as the upper candidate when appropriate. Use responsive variants on
  cards, detail heroes, article images, and video posters.
- Preserve animation frame count, timing, transparency, and looping when
  deriving previews from animated WebP sources.
- Keep `video` pointed at the full-resolution detail asset. Its matching
  `-480w.mp4`, `-720w.mp4`, and `-960w.mp4` encodes are discovered automatically
  for cards, heroes, and inline videos. Use native source media queries that
  account for layout width and pixel density. Generate missing encodes with
  `npm run media:generate -- --videos`. The generator skips existing video
  previews. When replacing a video, remove only that video's old width-suffixed
  MP4s before regenerating.
  Derive video dimensions with `ffprobe` and reserve the actual video aspect
  ratio before loading. Posters use responsive image overlays in that same
  stable frame; do not force every viewport to download the largest poster.
- Encode published MP4 files as H.264 High Profile with `yuv420p` pixel format
  and fast-start metadata. Preserve source frame rate, aspect ratio, and color
  tags. Strip all audio tracks from every published MP4, including originals
  and previews. The video generator uses a slow preset and CRF 25.
- Video preload is intentionally eager so playback is ready before a visitor
  scrolls it into view. Keep autoplay muted and viewport-aware, remove posters
  only after the first frame is decoded, respect reduced-motion preferences,
  and leave native controls disabled.

## Deployment and safety

Only pushes to `main` or `master` trigger automatic Pages deployment. Pushes
that change only `.gitignore`, `README.md`, or `LICENSE` are ignored. The
workflow also supports manual deployment via `workflow_dispatch`.

The worktree may contain unrelated, uncommitted, or partially staged content. Inspect Git status and both staged and unstaged diffs before editing. Preserve unrelated work, do not stage files unless asked, and avoid broad cleanup or destructive Git commands.
