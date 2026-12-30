import { z } from 'astro/zod';

const skillMetadataSchema = z
  .object({
    /** 目录、详情页与文档中展示的名称；缺省时使用 frontmatter 的 name */
    title: z.string().min(1).optional(),
    /** 目录页上的分类标签；可选 */
    category: z.string().min(1).optional(),
    /** 目录页排序，数字越小越靠前；缺省时按 name 排在已排序项之后 */
    order: z.coerce.number().int().positive().optional(),
    /** 供人自己操作的入口文案与站内路径（可选，成对出现） */
    humanActionLabel: z.string().min(1).optional(),
    humanActionHref: z
      .string()
      .regex(/^\/(?!\/)/)
      .optional(),
  })
  .refine((metadata) => Boolean(metadata.humanActionLabel) === Boolean(metadata.humanActionHref), {
    message: 'humanActionLabel 与 humanActionHref 必须同时配置',
  });

/**
 * Agent Skill 的 SKILL.md frontmatter 约定。
 * 只要求 name 与 description；简单的 Skill 可以直接写一段提示词正文。
 * title / category / order 等站点展示信息按需放在可选的 metadata 中。
 */
export const skillSchema = z.object({
  name: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'name 只能使用小写字母、数字与连字符'),
  description: z.string().min(20).max(1024),
  metadata: skillMetadataSchema.optional(),
});
