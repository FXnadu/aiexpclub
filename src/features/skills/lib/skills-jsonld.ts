import { siteConfig } from '@/shared/config/site';
import type { JsonLdNode } from '@/shared/seo';
import { getSkillTitle, skillHref, type SkillEntry } from './skills';

/** Skills 目录页的 ItemList 结构化数据，对应页面上可见的 Skill 列表。 */
export function skillsItemListNode(
  skills: readonly SkillEntry[],
  siteUrl: string = siteConfig.url,
): JsonLdNode {
  const site = new URL(siteUrl);
  const listUrl = new URL('/skills/', site).toString();

  return {
    '@type': 'ItemList',
    '@id': `${listUrl}#list`,
    name: 'AIExpClub Skills',
    numberOfItems: skills.length,
    itemListElement: skills.map((skill, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: getSkillTitle(skill),
      description: skill.data.description,
      url: new URL(skillHref(skill), site).toString(),
    })),
  };
}
