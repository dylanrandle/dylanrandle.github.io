# Dylan Randle — Portfolio

Dylan Randle's personal portfolio is a static TypeScript site deployed to
GitHub Pages. Its primary pages are:

- Home shows all publications and projects in separate horizontally scrollable rows. The project row starts with both video demos.
- Publications groups papers by research write-up.
- Projects lists systems and experiments without publications.
- Blog contains essays and notes, newest first.
- About renders the full résumé as HTML.

## Requirements

- Node.js 26 (see `.nvmrc`)
- npm 11+
- FFmpeg (`ffprobe` reads video dimensions during rendering; `ffmpeg` creates video variants)
- TeX Live with `latexmk` when regenerating the résumé PDF

Packages used to build and render the website belong in `dependencies`,
following [Astro's dependency guidance](https://docs.astro.build/en/basics/project-structure/#packagejson).
This includes Markdown, math, HTML, and image processing. Type-checking,
formatting, browser testing, and the test preview server belong in
`devDependencies`. Local development and CI validation install both groups;
deployment publishes only the generated `dist/` files.

## Local development

```sh
npm install
npm run dev
```

The development server is available at `http://localhost:4321` by default.
Draft projects and posts are hidden by default. Run `SHOW_DRAFTS=true npm run dev` to preview them locally. For a static build that includes drafts, run `SHOW_DRAFTS=true npm run build`.

Install Playwright's managed Chromium browser once before running the complete
validation suite:

```sh
npm run setup:e2e
```

## Validation

```sh
npm run check
git diff --check
```

`npm run check` tests the content model and media resolution, type-checks the site, verifies the generated résumé artifacts,
checks formatting, builds `dist`, checks every generated internal link and
asset, and runs the Playwright smoke tests in Chromium. The browser tests cover
top-level routes, card routing, active navigation, theme persistence, the résumé
download, and mobile overflow. They make behavioral assertions and do not
maintain screenshot baselines. External links are intentionally not fetched.

Every individual validation command follows the `check:<area>` convention:
`check:unit`, `check:astro`, `check:resume`, `check:format`, `check:e2e`, and `check:links`.

## Content

### Collections and routing

| Index        | Markdown directory      | Selection                            | Detail route            |
| ------------ | ----------------------- | ------------------------------------ | ----------------------- |
| Publications | `src/content/projects/` | At least one paper in `publications` | `/publications/<slug>/` |
| Projects     | `src/content/projects/` | Empty or omitted `publications`      | `/projects/<slug>/`     |
| Blog         | `src/content/posts/`    | Essays and notes                     | `/posts/<slug>/`        |

Publications and Projects follow the [manual portfolio order](#profile-and-résumé).
Blog posts appear newest first. Index cards display the article date.

### Article structure

The Markdown filename without `.md` is the stable ID and route slug. Frontmatter supplies
the title, card description, date, category, tags, optional media, and resource
`links` (`label` and `href`). Both collections use the reusable runtime schema
in `src/data/content-schema.ts`; `src/content.config.ts` connects it to Astro.
`src/lib/read-content.ts` reads and validates the same frontmatter directly in Node
for the résumé generator and tests, using Astro's Markdown parser.

Give every post, project, and research write-up at least two section headings
using `##` or `###`. Each needs a unique anchor. The browser tests check that
“On this page” links to every such heading in order. This navigation collapses
at widths up to 820px and stays open in a sidebar on wider screens.

### Website and résumé descriptions

Project Markdown is the source of truth for project and publication metadata.
The required top-level `description` uses a personal voice for website cards,
article headers, and page metadata. An optional `resume` block can override the
`title`, `description`, or `date`. Use `resume.description` for concise, formal
wording in both the HTML résumé and PDF, and `resume.date` when the project's
completion differs from the article date. Each omitted field inherits its
top-level value. Description overrides must be nonempty; omit the field to
reuse the website wording. Résumé project dates show the month and year in
`America/New_York`. Keep long explanations in the body.

```yaml
description: I built a Rubik's Cube robot to beat my childhood solving times.
resume:
  description: Built a cube-solving robot with camera-based perception and custom motor hardware.
```

Both descriptions stay in the same Markdown file. Keep their underlying facts
consistent while adapting the voice and emphasis to each audience.

### Publications and authors

Each research write-up gets one card, even when it covers several papers.
The first paper supplies the card title and the author list on the Publications
index. Cards preserve the title as written. HTML and PDF résumé citations
append a period to the title and use the paper's publication year. Author lists
bold only the profile author's citation, including any equal-contribution
asterisk.

Research entries contain a `publications` array. Each publication has a globally
unique `id`, formal `title` (defaults to the project title), `authors`, `kind`
(`conference`, `preprint`, or `thesis`), `venue`, `year`, and optional `track`.
For workshop papers, use the host conference as `venue` and name the workshop
in `track` (for example, `CoRL` and `R2RL Workshop`). The research article
footer uses the optional `status` for poster selections and ongoing reviews.
Use `resumeVenue` to replace the entire venue line on the résumé, including
the year. For example, `Preprint, 2026` displays exactly as written.

Each author defines a full `name` and abbreviated `citation`,
with optional `role` (`lead` or `advisor`) and `equalContribution`.
Publication IDs support references such as `thesisPublicationId` in education.

### Resources and collaborator credits

Article footers use the author records for a short collaborator sentence,
preserving lead, advisor, and equal-contribution credits. When a write-up
covers multiple papers, the footer credits shared authors once.

Keep all resource URLs in the article's top-level `links` array, including
papers, repositories, documentation, slides, and videos. Each link has a `label`
and `href`, and the array order is the order shown in the closing blockquote.
The array defaults to empty when omitted. Publications do not define their own
links or link anchors. Keep facts and resource URLs in frontmatter rather than
repeating them in the body. Team credits for projects without publications can
remain in their Markdown prose.

### Categories and tags

- `category` is an optional, free-form label shown above detail-page titles.
  When omitted, it defaults to the section's singular label (`Publication`,
  `Project`, or `Post`).
- `tags` is a list of topic labels shown as plain, non-clickable pills in the
  detail-page header. It defaults to an empty list and is not shown on cards.

Neither field controls routes, index membership, ordering, résumé selection,
filtering, or social metadata.

## Profile and résumé

`src/data/profile.ts` is the editing surface for personal information. Its
`profileData` contains identity, introduction, professional links, employment,
education, invited talks, and skills. It contains no file loading or résumé assembly logic.
Each invited talk records its host, topic, and period. Repeat invitations can
share one entry listing both dates.
An education entry can use `thesisPublicationId` to draw its thesis title from
Markdown instead of repeating that title.

Edit `resumeSelection` in `src/data/profile.ts` to set the order for the homepage
rows, the Publications and Projects pages, and both the HTML and PDF résumés.
Publications appear before Projects. Each list controls its own section.

- `publications` lists research write-ups. Each gets one website card and
  contributes all its papers to the résumé in frontmatter order.
- `projects` lists project write-ups in display order.

Both lists use filenames from `src/content/projects/` without `.md`, such as
`rubiks-cube-robot` or `differential-equation-nn`. Dates and publication years
do not affect the manual order. Published entries outside the corresponding
list appear after the selected entries on the website, newest article first.
Only selected entries appear on the résumé.

`getProfile()` in `src/lib/resume.ts` reads Markdown, resolves the selections and
thesis references, and validates the result with `src/data/profile-schema.ts`.
Unknown, draft, or repeated references fail validation, as do publication
selections that contain no papers. Duplicate project and publication IDs also
fail validation. The HTML résumé and TeX/PDF generator consume this same result.
Regenerate after edits that affect the résumé:

```sh
npm run resume:generate
npm run check:resume
```

`resume/DylanRandleResume.tex.template` owns the résumé's TeX layout.
`resume/DylanRandleResume.tex` and `public/assets/docs/DylanRandleResume.pdf`
are generated artifacts stamped with a fingerprint of the resolved profile,
contact-link presentation, résumé theme, generator, template, and portrait.
Changes to the resolved résumé data, including selection order, invalidate the
artifacts; article prose and metadata unused by the résumé do not. Edit the
maintained data or template, not the generated files.

## Media

### Authoring images and videos

Published assets live beneath `public/assets/` and use root-relative URLs such as
`/assets/images/example.webp`. Image metadata belongs together in an object:

```yaml
image:
  src: /assets/images/example.webp
  alt: A descriptive explanation of the image
  fit: cover # Optional; defaults to contain.
```

`image.src` points to the full-detail asset, and `image.alt` is required.
If you set `video`, point it at the full-resolution MP4 and include an
`image` for the responsive poster and accessible description. Strip all audio
tracks from the original before publishing. A unit test uses `ffprobe` to
check originals and previews in `public/assets/videos/` for audio tracks.

### Responsive variants

`src/lib/media.ts` derives responsive metadata from the files at render time.
It discovers `example-480w.webp`, `example-720w.webp`, and `example-960w.webp`,
checks their dimensions, aspect ratios, and animation metadata, and reuses a
smaller original without upscaling. A same-size WebP beside a JPEG/PNG is used
for the website; the authored source stays available for uses such as the TeX
résumé and social metadata.

A matching set of `demo-480w.mp4`, `demo-720w.mp4`, and `demo-960w.mp4` is
discovered for videos. Native `<source media>` rules select a version based on
layout width and display density. Cards use the largest available preview as
their fallback. Detail pages retain the original as a fallback.

### Rendering and playback

`src/lib/render-media.ts` uses four contexts to select the sizing rules in
`src/config.ts`. The two card layouts need different image and video widths.

| Context    | Where it appears                         | Sizing                                                                            |
| ---------- | ---------------------------------------- | --------------------------------------------------------------------------------- |
| `featured` | Homepage rows                            | 87% of the track through 600px, two cards across through 820px, then three across |
| `card`     | Publications, Projects, and Blog indexes | Full-width media on mobile, a side column on wider screens                        |
| `hero`     | Top of an article                        | Page width with a height cap                                                      |
| `article`  | Images and videos in the article body    | Text column width                                                                 |

Detail images can use the original or a derived size. Lazy card images use
their actual display width via `sizes="auto"`. The layout hints in
`src/config.ts` guide detail image selection and provide fallbacks for cards.
Contained images are sized to their visible area, including the hero height cap.
Video posters use a responsive image overlay until the first video frame is
available. Article frames reserve the video's actual aspect ratio before either asset
loads, preventing the poster-to-video transition from shifting the article.

For cover videos, source selection accounts for cropping to the card frame.
Videos preload eagerly, loop silently, and pause outside the viewport.
Playback respects reduced-motion preferences and keeps native controls disabled.

### Generating and replacing assets

Do not author `previewImages`, `previewVideos`, or dimensions in frontmatter.
Run `npm run media:generate` to refresh images. Add `-- --videos` to also
generate missing MP4 previews without audio.

```sh
npm run media:generate -- --videos
```

The generator skips existing MP4 previews. When replacing `demo.mp4`, remove
only its old `demo-480w.mp4`, `demo-720w.mp4`, and `demo-960w.mp4` variants
before running the command above. Otherwise cards may still play the old video.

Builds inspect assets without re-encoding them. Both the detail hero and rendered
article slot resolve media on every render. Metadata stays out of Astro's
Markdown cache and cached `getStaticPaths()` props, so replacing an asset does
not leave stale dimensions.

## Routes and project structure

Astro creates routes from `src/pages/`. Shared layout and presentation belong
in `src/layouts/` and `src/components/`; site-wide tokens and responsive styles
live in `src/styles/global.css`. Shared route metadata, UI and professional-link
labels, date settings, media sizing, and theme colors live in `src/config.ts`.
It has no dependency on the profile. `src/lib/site.ts` derives site identity and
professional-link presentation directly from `profileData`, so rendering a
footer, portrait, or introduction does not need to load project Markdown.
`ContentDetail` and `ContentIndexLayout` handle detail and index pages for
Publications, Projects, and Blog. Detail routes cache entry IDs and read current
content when rendering, so frontmatter edits appear in the development preview.
Only articles with rendered equations include math styles.

`HorizontalList` handles responsive card widths, scroll snapping, and independent
navigation controls for the two homepage rows.
`ContentFooter` renders the compact collaborator-and-links ending, and
`ProfileLinks` shares the home/footer link rendering. Tests derive the expected
content inventory from Markdown and independently check rendered routes, media
behavior, citations, and links. The generated site also includes
`404.html`, `robots.txt`, and sitemap files.

The data flow is organized by responsibility:

| Responsibility                                     | Location                                         |
| -------------------------------------------------- | ------------------------------------------------ |
| Profile data and shared portfolio order            | `src/data/profile.ts`                            |
| Authored articles, project facts, and publications | `src/content/`                                   |
| Shared validation contracts                        | `src/data/*-schema.ts`, `src/data/validation.ts` |
| Published Astro collection queries                 | `src/lib/content.ts`                             |
| Direct Markdown reading for Node scripts           | `src/lib/read-content.ts`                        |
| Résumé assembly and publication formatting         | `src/lib/resume.ts`, `src/lib/publications.ts`   |
| Site identity and link presentation                | `src/lib/site.ts`                                |
| Page structure and rendering                       | `src/pages/`, `src/layouts/`, `src/components/`  |

The About page and résumé generator call `getProfile()` to assemble the résumé.
Browser tests also call it to check the rendered content. Identity-only consumers
import `profileData` or the derived helpers in `src/lib/site.ts`.

## Deployment

`.github/workflows/pages-deploy.yml` runs the complete validation command and
deploys `dist/` to `https://dylanrandle.github.io` using GitHub Pages.
Automatic deployment runs on pushes to `main` or `master`, except when all
changes are limited to `.gitignore`, `README.md`, and `LICENSE`. The workflow
also supports manual deployment via `workflow_dispatch`.
