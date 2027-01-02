import { siteConfig } from '@/shared/config/site';
import {
  getSkillTitle,
  listSkillReferences,
  skillHref,
  skillRawHref,
  skillReferenceHref,
  type SkillEntry,
} from './skills';

export interface SkillManifestEntry {
  name: string;
  title: string;
  description: string;
  category?: string;
  url: string;
  rawUrl: string;
  /** 分节原文（渐进披露）：按需读取，不改 url / rawUrl 的约定 */
  references: {
    file: string;
    url: string;
  }[];
  humanAction?: {
    label: string;
    url: string;
  };
}

export interface SkillsManifest {
  name: string;
  title: string;
  description: string;
  url: string;
  count: number;
  skills: SkillManifestEntry[];
}

/** /skills/index.json 的内容：供 AI 或工具发现全部 Skill 的结构化目录。 */
export function buildSkillsManifest(
  skills: readonly SkillEntry[],
  siteUrl: string = siteConfig.url,
): SkillsManifest {
  const site = new URL(siteUrl);
  return {
    name: siteConfig.name,
    title: 'AIExpClub Skills',
    description: 'AIExpClub 对外开放的 Agent Skills 目录。',
    url: new URL('/skills/', site).toString(),
    count: skills.length,
    skills: skills.map((skill) => {
      const metadata = skill.data.metadata;
      const humanActionLabel = metadata?.humanActionLabel;
      const humanActionHref = metadata?.humanActionHref;
      return {
        name: skill.id,
        title: getSkillTitle(skill),
        description: skill.data.description,
        ...(metadata?.category ? { category: metadata.category } : {}),
        url: new URL(skillHref(skill), site).toString(),
        rawUrl: new URL(skillRawHref(skill), site).toString(),
        references: listSkillReferences(skill).map(({ file }) => ({
          file,
          url: new URL(skillReferenceHref(skill, file), site).toString(),
        })),
        ...(humanActionLabel && humanActionHref
          ? {
              humanAction: {
                label: humanActionLabel,
                url: new URL(humanActionHref, site).toString(),
              },
            }
          : {}),
      };
    }),
  };
}
