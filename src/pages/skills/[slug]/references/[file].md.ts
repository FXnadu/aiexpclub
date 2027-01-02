import type { APIRoute } from 'astro';
import { getSkillReferenceStaticPaths } from '@/features/skills';

export async function getStaticPaths() {
  return getSkillReferenceStaticPaths();
}

interface Props {
  body: string;
}

/** 技能包分节原文：SKILL.md 只做分流，AI 按需读取对应这一份。 */
export const GET: APIRoute<Props> = ({ props }) =>
  new Response(props.body, {
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
