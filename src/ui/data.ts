import { projects, type Project } from '../content/site';
export type Study = Project & { study: NonNullable<Project['study']> };
export const featured = projects.filter((p): p is Study => !!p.study);
/** Technologies by number of projects, most used first. */
export const tally = (() => {
  const m = new Map<string, Project[]>();
  for (const p of projects) for (const t of p.stack) m.set(t, [...(m.get(t) ?? []), p]);
  return [...m].map(([name, used]) => ({ name, used })).sort((a, b) => b.used.length - a.used.length || a.name.localeCompare(b.name));
})();
export const kinds = [...new Set(projects.map((p) => p.kind))];
export const cover = (slug: string): string => (__COVERS__.includes(slug) ? `/work/${slug}/cover.jpg` : `/art/${slug}/cover.webp`);
export const glassArt = (slug: string): string => (__COVERS__.includes(slug) ? `/work/${slug}/cover.jpg` : `/art/${slug}/glass.webp`);
