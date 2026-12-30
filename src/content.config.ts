import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { skillSchema } from './features/skills/schema';

/**
 * 内容集合注册表：只负责连接目录、加载器与功能 schema，不写业务逻辑。
 * 每个 Skill 是 src/features/skills/packages/<name>/SKILL.md 一份独立技能包。
 */
const skills = defineCollection({
  loader: glob({
    pattern: '*/SKILL.md',
    base: './src/features/skills/packages',
    generateId: ({ entry }) => entry.replace(/\/SKILL\.md$/, ''),
  }),
  schema: skillSchema,
});

export const collections = { skills };
