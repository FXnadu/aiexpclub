import fs from 'node:fs';
import path from 'node:path';
import { getCollection, type CollectionEntry } from 'astro:content';

/** content collection 中的一条 Skill（Skill 包位于 packages/<name>/SKILL.md）。 */
export type SkillEntry = CollectionEntry<'skills'>;

const PACKAGES_DIR = path.join('src', 'features', 'skills', 'packages');

/**
 * 读取全部 Skill，并按可选的 metadata.order、name 排序。
 * name 必须与目录名一致，保证 /skills/<name>/ 与 SKILL.md 的路径稳定。
 */
export async function getSkills(): Promise<SkillEntry[]> {
  const entries = await getCollection('skills');
  const sorted = [...entries].sort((a, b) => {
    const orderA = a.data.metadata?.order ?? Number.MAX_SAFE_INTEGER;
    const orderB = b.data.metadata?.order ?? Number.MAX_SAFE_INTEGER;
    const orderDiff = orderA - orderB;
    return orderDiff !== 0 ? orderDiff : a.id.localeCompare(b.id);
  });
  const seen = new Set<string>();
  for (const entry of sorted) {
    if (entry.id !== entry.data.name) {
      throw new Error(
        `skills: ${entry.id}/SKILL.md 的 name "${entry.data.name}" 必须与目录名 "${entry.id}" 一致`,
      );
    }
    if (seen.has(entry.id)) throw new Error(`skills: 重复的 Skill "${entry.id}"`);
    seen.add(entry.id);
  }
  return sorted;
}

/** 动态路由共用的 getStaticPaths 数据。 */
export async function getSkillStaticPaths() {
  const skills = await getSkills();
  return skills.map((skill) => ({ params: { slug: skill.id }, props: { skill } }));
}

/** Skill 的简洁 HTML 页面地址（目录式 URL），可直接发给 AI 打开。 */
export function skillHref(skill: SkillEntry): string {
  return `/skills/${skill.id}/`;
}

/** 原始 Agent Skill 包地址，可直接交给支持读取 URL 的 AI。 */
export function skillRawHref(skill: SkillEntry): string {
  return `${skillHref(skill)}SKILL.md`;
}

/** 读取仓库中的原始 SKILL.md（含 frontmatter），用于静态输出。 */
export function readSkillSource(skill: SkillEntry): string {
  const relativePath = skill.filePath ?? path.join(PACKAGES_DIR, skill.id, 'SKILL.md');
  return fs.readFileSync(path.resolve(process.cwd(), relativePath), 'utf8');
}

/** 读取 SKILL.md 的正文（去掉 frontmatter），用于详情页安全展示提示词原文。 */
export function readSkillBody(skill: SkillEntry): string {
  return readSkillSource(skill)
    .replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n?/, '')
    .trim();
}

/** 站点展示名称：优先 metadata.title，否则退回 frontmatter 的 name。 */
export function getSkillTitle(skill: SkillEntry): string {
  return skill.data.metadata?.title ?? skill.data.name;
}
