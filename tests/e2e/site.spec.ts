import { expect, test } from '@playwright/test';
import { loadEnv } from 'vite';
import {
  CONTENT_SECTIONS,
  contentDetailPath,
  NAV_ITEMS,
  ROUTES,
  UI_LABELS,
} from '../../src/config.ts';
import { resumeSelection } from '../../src/data/profile.ts';
import { formatContentDate } from '../../src/lib/dates.ts';
import { getProfile } from '../../src/lib/resume.ts';
import { SITE } from '../../src/lib/site.ts';
import { readContentEntries } from '../../src/lib/read-content.ts';
import { resolveContentMedia } from '../../src/lib/media.ts';

const profile = getProfile();

const showDrafts =
  loadEnv('production', process.cwd(), 'SHOW_DRAFTS').SHOW_DRAFTS === 'true';
const contentInventory = {
  projects: readContentEntries('projects').filter(
    ({ data }) => showDrafts || !data.draft,
  ),
  posts: readContentEntries('posts').filter(
    ({ data }) => showDrafts || !data.draft,
  ),
};

const portfolioEntries = (section: keyof typeof resumeSelection) => {
  const ids: readonly string[] = resumeSelection[section];
  const entries = contentInventory.projects.filter(
    ({ data }) => data.publications.length > 0 === (section === 'publications'),
  );
  return [
    ...ids.flatMap((id) => entries.filter((entry) => entry.id === id)),
    ...entries
      .filter(({ id }) => !ids.includes(id))
      .sort((a, b) => b.data.date.valueOf() - a.data.date.valueOf()),
  ];
};

test('every article has an On this page link for each section heading', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  for (const [key, section] of Object.entries(CONTENT_SECTIONS)) {
    const entries =
      key === 'posts'
        ? contentInventory.posts
        : contentInventory.projects.filter(
            ({ data }) =>
              data.publications.length > 0 === (key === 'publications'),
          );
    for (const { id } of entries) {
      const path = contentDetailPath(section, id);
      await page.goto(path, { waitUntil: 'domcontentloaded' });
      const toc = page.getByRole('navigation', { name: 'On this page' });
      await expect(toc, path).toBeVisible();
      const targets = await page
        .locator('.prose h2, .prose h3')
        .evaluateAll((headings) => headings.map((heading) => '#' + heading.id));
      expect(targets.length, path).toBeGreaterThanOrEqual(2);
      expect(targets, path).not.toContain('#');
      expect(new Set(targets).size, path).toBe(targets.length);
      const links = await toc
        .locator('a')
        .evaluateAll((anchors) =>
          anchors.map((anchor) => anchor.getAttribute('href')),
        );
      expect(links, path).toEqual(targets);
    }
  }
});

test('home rows include every write-up in the same order as their indexes', async ({
  page,
}) => {
  for (const section of ['publications', 'projects'] as const) {
    const route = ROUTES[section];
    await page.goto(ROUTES.home.href);
    const links = page
      .getByRole('region', { name: route.label })
      .locator('.content-card > a');
    const hrefs = await links.evaluateAll((nodes) =>
      nodes.map((node) => node.getAttribute('href')),
    );
    expect(hrefs).toEqual(
      portfolioEntries(section).map(({ id }) =>
        contentDetailPath(CONTENT_SECTIONS[section], id),
      ),
    );
    await page.goto(route.href);
    expect(
      await page
        .locator('.content-card > a')
        .evaluateAll((nodes) => nodes.map((node) => node.getAttribute('href'))),
    ).toEqual(hrefs);
  }
});

const topLevelPages = [
  {
    path: ROUTES.home.href,
    title: new RegExp(`${SITE.title} · ${SITE.tagline}`),
  },
  {
    path: ROUTES.projects.href,
    title: new RegExp(`${ROUTES.projects.label} · ${SITE.title}`),
  },
  {
    path: ROUTES.publications.href,
    title: new RegExp(`${ROUTES.publications.label} · ${SITE.title}`),
  },
  {
    path: ROUTES.blog.href,
    title: new RegExp(`${ROUTES.blog.label} · ${SITE.title}`),
  },
  {
    path: ROUTES.about.href,
    title: new RegExp(`${ROUTES.about.label} · ${SITE.title}`),
  },
] as const;

const contentIndexes = [
  CONTENT_SECTIONS.projects,
  CONTENT_SECTIONS.posts,
] as const;

test('top-level pages render successfully', async ({ page }) => {
  for (const entry of topLevelPages) {
    const response = await page.goto(entry.path);

    expect(
      response?.ok(),
      `${entry.path} should return a successful response`,
    ).toBe(true);
    await expect(page).toHaveTitle(entry.title);
    await expect(page.locator('main h1').first()).toBeVisible();
  }
});

test('index pages have one section heading and date-only card metadata', async ({
  page,
}) => {
  for (const route of [ROUTES.publications, ROUTES.projects, ROUTES.blog]) {
    await page.goto(route.href);
    await expect(page.locator('.page-header h1')).toHaveText(route.label);
    await expect(
      page.locator(
        '.page-header .eyebrow, .content-card-placeholder, .related-papers',
      ),
    ).toHaveCount(0);
    const cards = page.locator('.content-card');
    await expect(
      cards.locator('.content-card-body > time:first-child'),
    ).toHaveCount(await cards.count());
  }
});

for (const entry of contentIndexes) {
  test(`${entry.singularLabel} cards open the correct detail routes`, async ({
    page,
  }) => {
    await page.goto(entry.indexPath);

    const cardLinks = page.locator('.content-card > a');
    const expectedEntries =
      entry.collection === 'projects'
        ? portfolioEntries('projects')
        : contentInventory.posts.toSorted(
            (a, b) => b.data.date.valueOf() - a.data.date.valueOf(),
          );
    expect(expectedEntries.length).toBeGreaterThan(0);
    await expect(cardLinks).toHaveCount(expectedEntries.length);
    await expect(page.locator('.content-card-body > p')).toHaveText(
      expectedEntries.map(({ data }) => data.description),
    );

    const hrefs = await cardLinks.evaluateAll((links) =>
      links.map((link) => link.getAttribute('href')),
    );
    expect(hrefs).toEqual(
      expectedEntries.map((record) => contentDetailPath(entry, record.id)),
    );
    const routePattern = new RegExp(`^${entry.detailBase}/[^/]+/$`);
    expect(
      hrefs.every((href) => href !== null && routePattern.test(href)),
    ).toBe(true);

    // Exercise distinct website/résumé wording when the collection has it.
    const example =
      expectedEntries.find(({ data }) => data.resume?.description) ??
      expectedEntries[0];
    const detailPath = contentDetailPath(entry, example.id);
    await page.locator(`.content-card > a[href="${detailPath}"]`).click();
    await expect(page).toHaveURL(new RegExp(`${entry.detailBase}/[^/]+/$`));
    await expect(page.locator('main h1').first()).toBeVisible();
    await expect(page.locator('.page-header .lede')).toHaveText(
      example.data.description,
    );
    for (const selector of [
      'meta[name="description"]',
      'meta[property="og:description"]',
      'meta[name="twitter:description"]',
    ]) {
      await expect(page.locator(selector)).toHaveAttribute(
        'content',
        example.data.description,
      );
    }
  });
}

test('navigation identifies the active top-level page', async ({ page }) => {
  for (const entry of NAV_ITEMS) {
    await page.goto(entry.href);

    const currentLink = page.locator('.nav-links a[aria-current="page"]');
    await expect(currentLink).toHaveCount(1);
    await expect(currentLink).toHaveText(entry.label);
    await expect(currentLink).toHaveAttribute('href', entry.href);
  }
});

test('theme selection persists across reloads', async ({ page }) => {
  await page.goto(ROUTES.home.href);

  const root = page.locator('html');
  const initialTheme = await root.getAttribute('data-theme');
  expect(['light', 'dark']).toContain(initialTheme);

  const nextTheme = initialTheme === 'dark' ? 'light' : 'dark';
  await page.getByRole('button', { name: UI_LABELS.themeToggle }).click();
  await expect(root).toHaveAttribute('data-theme', nextTheme);

  await page.reload();
  await expect(root).toHaveAttribute('data-theme', nextTheme);
  expect(await page.evaluate(() => localStorage.getItem('theme'))).toBe(
    nextTheme,
  );
});

test('About renders the canonical résumé and offers its PDF', async ({
  page,
  request,
}) => {
  await page.goto(ROUTES.about.href);

  expect(profile.resume.projects.map(({ id }) => id)).toEqual(
    resumeSelection.projects,
  );
  expect(profile.resume.publications.map(({ id }) => id)).toEqual(
    resumeSelection.publications.flatMap((id) => {
      const entry = contentInventory.projects.find((entry) => entry.id === id)!;
      return entry.data.publications.map(({ id }) => id);
    }),
  );
  await expect(page.locator('.about-header h1')).toHaveText(ROUTES.about.label);
  await expect(page.locator('main .eyebrow')).toHaveCount(0);
  for (const link of await page.locator('.resume-nav a').all()) {
    const target = await link.getAttribute('href');
    await expect(page.locator(`${target} > h2`)).toHaveText(
      await link.innerText(),
    );
  }
  await expect(page.locator('#projects .project-list h3')).toHaveText(
    profile.resume.projects.map(({ title }) => title),
  );
  await expect(page.locator('#publications .publication-list h3')).toHaveText(
    profile.resume.publications.map(({ title }) => `${title}.`),
  );

  const sectionExpectations = [
    {
      name: 'summary',
      locator: page.locator('.resume-section.summary'),
      values: [profile.resume.summary],
    },
    {
      name: 'experience',
      locator: page.locator('#experience'),
      values: profile.resume.experience.flatMap((employer) => [
        employer.organization,
        employer.location,
        ...employer.roles.flatMap((role) => [
          role.title,
          role.period,
          ...role.bullets,
        ]),
      ]),
    },
    {
      name: 'education',
      locator: page.locator('#education'),
      values: profile.resume.education.flatMap((entry) => [
        entry.school,
        entry.degree,
        entry.period,
        entry.location,
        ...entry.bullets,
      ]),
    },
    {
      name: 'publications',
      locator: page.locator('#publications'),
      values: profile.resume.publications.flatMap((publication) => [
        publication.title,
        publication.authors.map(({ citation }) => citation).join(', '),
        publication.venue,
      ]),
    },
    {
      name: 'invited talks',
      locator: page.locator('#invited-talks'),
      values: profile.resume.invitedTalks.flatMap((talk) => [
        talk.host,
        talk.topic,
        talk.period,
      ]),
    },
    {
      name: 'projects',
      locator: page.locator('#projects'),
      values: profile.resume.projects.flatMap((project) => [
        project.title,
        project.date,
        project.description,
      ]),
    },
    {
      name: 'skills',
      locator: page.locator('#skills'),
      values: profile.resume.skills.flatMap((skill) => [
        skill.label,
        skill.value,
      ]),
    },
  ];

  const normalizeWhitespace = (value: string) =>
    value.replace(/\s+/g, ' ').trim();

  for (const section of sectionExpectations) {
    const renderedText = normalizeWhitespace(
      (await section.locator.textContent()) ?? '',
    );
    for (const value of section.values) {
      expect(
        renderedText,
        `The About ${section.name} section should render "${value}" from profile.ts`,
      ).toContain(normalizeWhitespace(value));
    }
  }

  for (const publication of profile.resume.publications) {
    await expect(
      page.locator('#publications').getByRole('link', {
        name: publication.title,
      }),
    ).toHaveAttribute('href', publication.href);
  }
  await expect(page.locator('#projects .project-list a')).toHaveCount(0);

  const resumeLink = page.getByRole('link', { name: 'Download résumé' });
  const resumePath = await resumeLink.getAttribute('href');
  expect(resumePath).toBe(profile.links.cv);

  const response = await request.get(resumePath!);
  expect(response.ok()).toBe(true);
  expect(response.headers()['content-type']).toContain('application/pdf');
});

test('motion-focused projects use muted looping video previews and heroes', async ({
  page,
}) => {
  const projects = await Promise.all(
    contentInventory.projects
      .filter(({ data }) => data.video)
      .map(async (entry) => {
        const media = await resolveContentMedia(entry.data);
        return {
          id: entry.id,
          section: entry.data.publications.length
            ? CONTENT_SECTIONS.publications
            : CONTENT_SECTIONS.projects,
          video: entry.data.video!,
          previewVideo: media.previewVideos?.[0]?.src ?? entry.data.video!,
        };
      }),
  );
  expect(projects.length).toBeGreaterThan(0);

  for (const project of projects) {
    const response = await page.goto(project.section.indexPath);
    const indexMarkup = await response!.text();
    const detailPath = contentDetailPath(project.section, project.id);
    const cardVideo = page.locator(
      `.content-card > a[href="${detailPath}"] video`,
    );
    await expect(cardVideo).toBeVisible();
    await expect(cardVideo).toHaveJSProperty('muted', true);
    await expect(cardVideo).toHaveJSProperty('loop', true);

    const source = await cardVideo
      .locator('source')
      .first()
      .getAttribute('src');
    expect(source).toBe(project.previewVideo);
    expect(indexMarkup).toContain('data-video-poster');

    await page.goto(detailPath);
    const heroVideo = page.locator('.article-hero video');
    await expect(heroVideo).toBeVisible();
    await expect(heroVideo).toHaveJSProperty('muted', true);
    await expect(heroVideo).toHaveJSProperty('loop', true);
    await expect(heroVideo).toHaveJSProperty('controls', false);
    await expect(heroVideo.locator('source').last()).toHaveAttribute(
      'src',
      project.video,
    );
  }
});

test('research demos keep the overview figures in the article body', async ({
  page,
}) => {
  for (const id of ['anchorq', 'uniwalm']) {
    await page.goto(contentDetailPath(CONTENT_SECTIONS.publications, id));
    await expect(page.locator('.article-hero video')).toBeVisible();
    const figure = page.locator(
      `.prose img[src="/assets/images/${id}-overview.webp"]`,
    );
    await expect(figure).toBeVisible();
    await expect(figure).toHaveAttribute('srcset', /.+/);
  }
});

test('loaded video previews show their first frame instead of the poster', async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(ROUTES.home.href);

  const videos = page.locator('.content-card video');
  await expect(videos).toHaveCount(
    contentInventory.projects.filter(({ data }) => data.video).length,
  );

  for (let index = 0; index < (await videos.count()); index += 1) {
    const video = videos.nth(index);
    await expect
      .poll(() =>
        video.evaluate(
          (element: HTMLVideoElement) =>
            element.readyState >= element.HAVE_CURRENT_DATA,
        ),
      )
      .toBe(true);
    await expect(
      video.locator('..').locator('[data-video-poster]'),
    ).toBeHidden();
    await expect(video).toHaveJSProperty('paused', true);
  }
});

for (const width of [390, 1440]) {
  test(`all image cards use visible responsive previews at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    for (const section of contentIndexes) {
      const expectedImages = contentInventory[section.collection].filter(
        ({ data }) =>
          data.image &&
          !data.video &&
          (section.collection !== 'projects' || data.publications.length === 0),
      );
      await page.goto(section.indexPath);
      await expect(
        page.locator('.content-card img:not([data-video-poster])'),
      ).toHaveCount(expectedImages.length);
      for (const entry of expectedImages) {
        const media = await resolveContentMedia(entry.data);
        const cardImage = page.locator(
          `.content-card > a[href="${contentDetailPath(section, entry.id)}"] img`,
        );
        await expect(cardImage).toHaveAttribute('alt', entry.data.image!.alt);
        await expect(cardImage).toHaveAttribute('src', media.imageSrc!);
        await expect(cardImage).toHaveAttribute(
          'srcset',
          media
            .previewImages!.map(({ src, width }) => `${src} ${width}w`)
            .join(', '),
        );
        await expect(cardImage).toHaveAttribute('sizes', /.+/);
        await cardImage.scrollIntoViewIfNeeded();
        await expect(cardImage).toBeVisible();
        await expect
          .poll(() =>
            cardImage.evaluate((image: HTMLImageElement) => ({
              path: image.currentSrc ? new URL(image.currentSrc).pathname : '',
              loaded: image.complete && image.naturalWidth > 0,
            })),
          )
          .toEqual({ path: media.previewImages![0].src, loaded: true });
      }
    }
  });
}

test('project pages end with collaborator credits and inline resource links', async ({
  page,
}) => {
  for (const entry of contentInventory.projects.filter(
    ({ data }) => data.links.length,
  )) {
    await page.goto(
      contentDetailPath(
        entry.data.publications.length
          ? CONTENT_SECTIONS.publications
          : CONTENT_SECTIONS.projects,
        entry.id,
      ),
    );
    const footer = page.locator('.content-footer');
    await expect(footer).toBeVisible();
    await expect(footer.getByRole('heading')).toHaveCount(0);
    await expect(footer.locator('ul, ol')).toHaveCount(0);
    const publications = entry.data.publications;
    const collaborators = [
      ...new Set(
        publications.flatMap(({ authors }) => authors.map(({ name }) => name)),
      ),
    ].filter((name) => name !== profile.displayName);
    if (collaborators.length) {
      const credits = footer.locator('.content-credits');
      await expect(credits).toHaveCount(1);
      const text = await credits.innerText();
      for (const name of collaborators)
        expect(text.split(name).length - 1).toBe(1);
    }
    expect(
      await footer.locator('.content-links a').evaluateAll((anchors) =>
        anchors.map((anchor) => ({
          label: anchor.textContent?.trim(),
          href: anchor.getAttribute('href'),
        })),
      ),
    ).toEqual(entry.data.links);
    await expect(
      page.locator(
        'a[href="#publications-heading"], a[href="#resources-heading"]',
      ),
    ).toHaveCount(0);
  }
});

test('Rubik project includes a separate inspection video', async ({ page }) => {
  await page.goto(
    contentDetailPath(CONTENT_SECTIONS.projects, 'rubiks-cube-robot'),
  );

  const heroVideo = page.locator('.article-hero video');
  const inspectionVideo = page.locator('.prose video');
  await expect(heroVideo).toBeVisible();
  await expect(heroVideo).toHaveCSS('object-fit', 'contain');
  await expect(inspectionVideo).toBeVisible();
  await expect(inspectionVideo).toHaveJSProperty('muted', true);
  await expect(inspectionVideo).toHaveJSProperty('loop', true);
  await expect(inspectionVideo).toHaveJSProperty('controls', false);
  await expect(inspectionVideo).toHaveAttribute('data-autoplay-video', '');

  await inspectionVideo.scrollIntoViewIfNeeded();
  await expect
    .poll(() =>
      inspectionVideo.evaluate((video: HTMLVideoElement) => !video.paused),
    )
    .toBe(true);

  const heroSource = await heroVideo
    .locator('source')
    .last()
    .getAttribute('src');
  const inspectionSource = await inspectionVideo
    .locator('source')
    .last()
    .getAttribute('src');
  expect(heroSource).toBeTruthy();
  expect(inspectionSource).toBeTruthy();
  expect(inspectionSource).not.toBe(heroSource);
});

test.describe('mobile layout', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('top-level pages do not overflow horizontally', async ({ page }) => {
    for (const entry of topLevelPages) {
      await page.goto(entry.path);

      const hasHorizontalOverflow = await page.evaluate(
        () =>
          document.documentElement.scrollWidth >
          document.documentElement.clientWidth,
      );
      expect(
        hasHorizontalOverflow,
        `${entry.path} should fit within the mobile viewport`,
      ).toBe(false);
    }
  });
});

test('publication citations bold only the profile author, including contribution markers', async ({
  page,
}) => {
  await page.goto(ROUTES.about.href);
  const citations = page.locator('#publications .publication-list > li');
  await expect(citations).toHaveCount(profile.resume.publications.length);
  for (const [index, publication] of profile.resume.publications.entries()) {
    await expect(citations.nth(index).locator('p strong')).toHaveText(
      publication.authors
        .filter(({ name }) => name === profile.displayName)
        .map(({ citation }) => citation),
    );
  }
});

test('publications group papers by write-up and use publication routes', async ({
  page,
}) => {
  const papers = portfolioEntries('publications').map((entry) => ({
    entry,
    paper: entry.data.publications[0],
  }));
  await page.goto(ROUTES.publications.href);
  const cards = page.locator('.content-card');
  await expect(cards).toHaveCount(papers.length);
  for (const [index, { entry, paper }] of papers.entries()) {
    const card = cards.nth(index);
    await expect(card.locator('.content-card-title')).toHaveText(
      paper.title ?? entry.data.title,
    );
    await expect(card.locator('a')).toHaveAttribute(
      'href',
      contentDetailPath(CONTENT_SECTIONS.publications, entry.id),
    );
    await expect(card.locator('.content-card-meta')).toHaveText(
      formatContentDate(entry.data.date, 'card'),
    );
    await expect(card.locator('.citation-authors')).toHaveText(
      paper.authors
        .map(
          (author) =>
            `${author.citation}${author.equalContribution ? '*' : ''}`,
        )
        .join(', '),
    );
    await expect(card.locator('.citation-authors strong')).toHaveText(
      paper.authors
        .filter(({ name }) => name === profile.displayName)
        .map(
          (author) =>
            `${author.citation}${author.equalContribution ? '*' : ''}`,
        ),
    );
    if (entry.data.image)
      await expect(card.locator('img')).toHaveAttribute('srcset', /.+/);
  }
  await cards.first().locator('a').click();
  await expect(page.locator('.nav-links a[aria-current="page"]')).toHaveText(
    ROUTES.publications.label,
  );
});

test('desktop keeps the full introduction and portrait when resized', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1366, height: 900 });
  await page.goto(ROUTES.home.href);
  const portrait = page.locator('.intro .portrait');
  const width = await portrait.evaluate((element) => element.clientWidth);
  expect(width).toBeGreaterThanOrEqual(160);

  await page.setViewportSize({ width: 1366, height: 768 });
  await expect(portrait).toHaveJSProperty('clientWidth', width);
  await expect(portrait).toBeInViewport({ ratio: 1 });
  await expect(page.locator('.intro .eyebrow')).toHaveCount(0);
  for (const selector of ['h1', '.intro-lede', '.intro-detail']) {
    await expect(page.locator(`.intro ${selector}`)).toBeInViewport({
      ratio: 1,
    });
  }
});

for (const [width, height] of [
  [390, 844],
  [1920, 1080],
]) {
  test(`home keeps the full intro and matching portfolio rows at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto(ROUTES.home.href);
    const rows = page.locator('main .featured');
    await expect(rows.locator('h2')).toHaveText([
      ROUTES.publications.label,
      ROUTES.projects.label,
    ]);
    await expect(page.locator('.intro-detail')).toBeVisible();
    const work = rows.last();
    if (width === 390) await work.scrollIntoViewIfNeeded();
    const demos = ['triskel', 'rubiks-cube-robot', 'golf-cv'];
    for (const id of width === 390 ? demos.slice(0, 1) : demos) {
      const card = work.locator(
        `a[href="${contentDetailPath(CONTENT_SECTIONS.projects, id)}"]`,
      );
      await expect(card.locator('video')).toBeInViewport({ ratio: 0.99 });
    }
    for (const [index, route] of [
      ROUTES.publications,
      ROUTES.projects,
    ].entries()) {
      const row = rows.nth(index);
      await expect(row.getByText('View all')).toHaveAttribute(
        'href',
        route.href,
      );
      const first = row.locator('article').first();
      if (width === 390) {
        const trackWidth = await row
          .locator('.track')
          .evaluate((el) => el.clientWidth);
        const cardWidth = await first.evaluate(
          (el) => el.getBoundingClientRect().width,
        );
        expect(cardWidth / trackWidth).toBeCloseTo(0.87, 2);
        const frame = await first.locator('.media-frame').boundingBox();
        expect(frame!.width / frame!.height).toBeCloseTo(16 / 9, 2);
      }
      const previous = row.getByRole('button', { name: /Previous/ });
      await expect(previous).toBeDisabled();
      await row.getByRole('button', { name: /Next/ }).click();
      await expect(first).not.toBeInViewport();
      if (width === 390 && index === 1) {
        const secondDemo = work.locator(
          `a[href="${contentDetailPath(CONTENT_SECTIONS.projects, demos[1])}"] video`,
        );
        await expect(secondDemo).toBeInViewport({ ratio: 0.99 });
      }
      await expect(rows.nth(1 - index).locator('.track')).toHaveJSProperty(
        'scrollLeft',
        0,
      );
      await previous.click();
      await expect(row.locator('.track')).toHaveJSProperty('scrollLeft', 0);
      await expect(previous).toBeDisabled();
    }
  });
}

test('article navigation collapses on small screens and stays open on desktop', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(
    contentDetailPath(CONTENT_SECTIONS.posts, 'graduation-from-harvard'),
  );
  const toc = page.getByRole('navigation', { name: 'On this page' });
  const toggle = toc.getByRole('button');
  const links = toc.locator('ol');
  await expect(toggle).toBeVisible();
  await expect(links).toBeHidden();
  await toggle.click();
  await expect(links).toBeVisible();
  await toc.getByRole('link').last().click();
  await expect(page).toHaveURL(/#an-extra-semester-for-my-thesis$/);
  await toggle.click();
  await expect(links).toBeHidden();
  await page.setViewportSize({ width: 820, height: 1000 });
  await expect(toggle).toBeVisible();
  await page.setViewportSize({ width: 821, height: 1000 });
  await expect(toggle).toBeHidden();
  await expect(links).toBeVisible();
});
