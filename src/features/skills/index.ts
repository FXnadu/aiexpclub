/**
 * skills 功能的公共出口。
 * 目录、简洁 Skill 页面与机器可读端点只从这里取用函数、类型与组件。
 */
export { default as SkillDetailPage } from './components/SkillDetailPage.astro';
export { default as SkillsPage } from './components/SkillsPage.astro';
export {
  getSkills,
  getSkillTitle,
  getSkillStaticPaths,
  readSkillBody,
  readSkillSource,
  skillHref,
  skillRawHref,
} from './lib/skills';
export type { SkillEntry } from './lib/skills';
export { skillsItemListNode } from './lib/skills-jsonld';
export { buildSkillsManifest } from './lib/skills-manifest';
export type { SkillManifestEntry, SkillsManifest } from './lib/skills-manifest';
