import type { APIRoute } from 'astro';
import { buildSkillsManifest, getSkills } from '@/features/skills';

/** 机器可读的 Skill 目录，供 AI 与工具发现全部技能包。 */
export const GET: APIRoute = async () => {
  const skills = await getSkills();
  return new Response(`${JSON.stringify(buildSkillsManifest(skills), null, 2)}\n`, {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
};
