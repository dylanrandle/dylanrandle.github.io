import { getCollection, type CollectionEntry } from 'astro:content';
import { CONTENT_SECTIONS, type ContentCollection } from '../config';
import { resumeSelection } from '../data/profile';

type PortfolioEntry = CollectionEntry<'projects'>;
export type ContentEntry = CollectionEntry<'posts'> | PortfolioEntry;

const showDrafts = import.meta.env.SHOW_DRAFTS === 'true';

const newestFirst = (a: ContentEntry, b: ContentEntry) =>
  b.data.date.valueOf() - a.data.date.valueOf();

const getPublishedEntries = <T extends ContentCollection>(collection: T) =>
  getCollection(collection, ({ data }) => showDrafts || !data.draft);

export const getPublishedPosts = async () =>
  (await getPublishedEntries(CONTENT_SECTIONS.posts.collection)).sort(
    newestFirst,
  );

// Website-only entries follow the manually ordered entries, newest first.
const inPortfolioOrder = (ids: readonly string[]) => {
  const rank = new Map(ids.map((id, index) => [id, index]));
  return (a: PortfolioEntry, b: PortfolioEntry) =>
    (rank.get(a.id) ?? ids.length) - (rank.get(b.id) ?? ids.length) ||
    newestFirst(a, b);
};

// The projects collection stores both kinds of write-up. Multiple papers
// on one write-up still produce a single publication card and detail page.
export const getPublishedPortfolio = async () => {
  const entries = await getPublishedEntries(
    CONTENT_SECTIONS.projects.collection,
  );
  const publications: PortfolioEntry[] = [];
  const projects: PortfolioEntry[] = [];
  for (const entry of entries) {
    if (entry.data.publications.length > 0) publications.push(entry);
    else projects.push(entry);
  }

  return {
    publications: publications.sort(
      inPortfolioOrder(resumeSelection.publications),
    ),
    projects: projects.sort(inPortfolioOrder(resumeSelection.projects)),
  };
};
