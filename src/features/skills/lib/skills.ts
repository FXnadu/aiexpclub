import fs from 'node:fs';
import path from 'node:path';
import { getCollection, type CollectionEntry } from 'astro:content';
import { siteConfig } from '@/shared/config/site';

/** content collection 中的一条 Skill（Skill 包位于 packages/<name>/SKILL.md）。 */
export type SkillEntry = CollectionEntry<'skills'>;

const PACKAGES_DIR = path.join('src', 'features', 'skills', 'packages');
/** Skill 包内的分节说明目录（渐进披露：SKILL.md 只做分流，细节放这里）。 */
const REFERENCES_DIR = 'references';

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

/** Skill 包内的一份分节文档（packages/<name>/references/<file>.md）。 */
export interface SkillReference {
  /** 文件名（含 .md），如 01-project.md */
  file: string;
  /** 文件原始内容 */
  body: string;
}

/** Skill 包所在目录：优先取内容集合记录的源文件位置，取不到再退回约定目录。 */
function skillPackageDir(skill: SkillEntry): string {
  const fromEntry = skill.filePath
    ? path.dirname(path.resolve(process.cwd(), skill.filePath))
    : null;
  if (fromEntry && fs.existsSync(fromEntry)) return fromEntry;
  return path.resolve(process.cwd(), PACKAGES_DIR, skill.id);
}

/**
 * 本地 `astro dev` 时把技能包正文里的生产域名换成站内相对路径，
 * 否则点开分节链接看到的是线上的旧文件；生产构建保持绝对地址不变。
 */
export function toServedSkillText(text: string): string {
  if (!import.meta.env?.DEV) return text;
  return text.replaceAll(siteConfig.url, '');
}

/** 原样输出的技能包文本（SKILL.md 与分节原文共用）。 */
function readServedSkillText(filePath: string): string {
  return toServedSkillText(fs.readFileSync(filePath, 'utf8'));
}

/** 列出 Skill 包的 references/*.md（按文件名排序，不递归子目录）；目录不存在返回空数组。 */
export function listSkillReferences(skill: SkillEntry): SkillReference[] {
  const dir = path.join(skillPackageDir(skill), REFERENCES_DIR);
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name.endsWith('.md'))
    .map((entry) => entry.name)
    .sort()
    .map((file) => ({ file, body: readServedSkillText(path.join(dir, file)) }));
}

/** 分节原文的站内路径：/skills/<name>/references/<file>。 */
export function skillReferenceHref(skill: SkillEntry, file: string): string {
  return `${skillHref(skill)}${REFERENCES_DIR}/${file}`;
}

/** 分节原文路由共用的 getStaticPaths 数据（params.file 不含 .md 后缀）。 */
export async function getSkillReferenceStaticPaths() {
  const skills = await getSkills();
  return skills.flatMap((skill) =>
    listSkillReferences(skill).map(({ file, body }) => ({
      params: { slug: skill.id, file: file.replace(/\.md$/, '') },
      props: { body },
    })),
  );
}

/** 读取仓库中的原始 SKILL.md（含 frontmatter），用于静态输出。 */
export function readSkillSource(skill: SkillEntry): string {
  const relativePath = skill.filePath ?? path.join(PACKAGES_DIR, skill.id, 'SKILL.md');
  return readServedSkillText(path.resolve(process.cwd(), relativePath));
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
