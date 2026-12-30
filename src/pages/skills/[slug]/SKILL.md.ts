import type { APIRoute } from 'astro';
import { getSkillStaticPaths, readSkillSource, type SkillEntry } from '@/features/skills';

export async function getStaticPaths() {
  return getSkillStaticPaths();
}

/** 原始 Agent Skill 包：保留 frontmatter，可直接下载或交给 AI 阅读。 */
export const GET: APIRoute<{ skill: SkillEntry }> = ({ props }) =>
  new Response(readSkillSource(props.skill), {
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
