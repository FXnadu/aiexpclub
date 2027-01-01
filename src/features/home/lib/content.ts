import { siteConfig } from '@/shared/config/site';

export interface HomeSection {
  label: string;
  href: string;
  number: string;
  meta: string;
  description: string;
  cta: string;
  /** 站外栏目（如 ima 知识库）：新窗口打开；href 为空表示入口已占位、链接待补 */
  external?: boolean;
}

type SectionDetail = Pick<HomeSection, 'meta' | 'description' | 'cta'>;

/** 首屏文案：Hero 的描述与按钮都在这里，改字不用动模板 */
export const HOME_HERO_COPY = {
  desc: '开放、免费、非盈利的 AI 探索俱乐部。 社群月报、成员项目与 Skills 都在这里。',
  joinCta: '加入俱乐部',
  joinHref: '/join/',
} as const;

/**
 * 站内栏目的标题与地址来自全站主导航；这里只补首页自己的数量与文案，
 * 序号按主导航顺序自动生成，栏目增删后不用再手工改编号。
 * 新增或改名主导航时，如果首页缺少对应详情会在构建期直接报错。
 * 注：`/yearbook/`（模型年鉴）已暂时从主导航下线，详情先留在下表，恢复时把导航项加回 site.ts 即可。
 * 注：知识库不再自建页面，改为站外入口，见下方 EXTERNAL_SECTIONS。
 */
const SECTION_DETAILS: Record<string, SectionDetail> = {
  '/monthly/': {
    meta: '每月一期',
    description: '每月把群里的讨论、经验与踩坑合订成一篇，攒够就发。',
    cta: '读最新一期',
  },
  '/projects/': {
    meta: '陆续更新',
    description: '成员自己发起的小项目：进度、记录和产出都公开，欢迎围观或加入。',
    cta: '查看项目',
  },
  '/yearbook/': {
    meta: '2025',
    description: '按年份整理的模型档案：能力、成本、适用场景与实测笔记。',
    cta: '翻阅年鉴',
  },
  '/skills/': {
    meta: '持续更新',
    description: '给 AI 用的 Agent Skills：每个 Skill 一份 SKILL.md，把链接交给 AI 打开即可。',
    cta: '打开 Skills',
  },
};

const NAV_SECTIONS: readonly HomeSection[] = siteConfig.nav.map((item, index) => {
  const details: SectionDetail | undefined = SECTION_DETAILS[item.href];
  if (!details) throw new Error(`home: missing section details for ${item.href}`);
  return {
    label: item.label,
    href: item.href,
    number: String(index + 1).padStart(2, '0'),
    ...details,
  };
});

/**
 * 站外栏目：站点不自建页面，只做入口。
 * - 知识库放在 ima 知识库，链接写在 siteConfig.external.imaKnowledge；
 *   留空时这一行仍会显示，但不可点击，文案提示链接待补。
 * - 成员分享已下线自建板块，改指向飞书文档（siteConfig.external.feishuShares）；
 *   没填链接时整行不出现，避免出现死链。
 */
const EXTERNAL_SECTION_DETAILS: Omit<HomeSection, 'number'>[] = [
  {
    label: '知识库',
    href: siteConfig.external.imaKnowledge,
    meta: 'ima 知识库',
    description: '共读攒下的笔记、论文拆解与工具用法都放在 ima 知识库里，站点不再另建一套页面。',
    cta: '打开知识库',
    external: true,
  },
  ...(siteConfig.external.feishuShares
    ? [
        {
          label: '成员分享',
          href: siteConfig.external.feishuShares,
          meta: '飞书文档',
          description:
            '羊毛、好用的工具、别人做的 PPT 与成员自己做的 HTML，统一收在飞书文档里；站点不再另建页面。',
          cta: '打开飞书文档',
          external: true,
        },
      ]
    : []),
];

const EXTERNAL_SECTIONS: HomeSection[] = EXTERNAL_SECTION_DETAILS.map((section, index) => ({
  ...section,
  number: String(siteConfig.nav.length + 1 + index).padStart(2, '0'),
}));

export const HOME_SECTIONS: readonly HomeSection[] = [...NAV_SECTIONS, ...EXTERNAL_SECTIONS];

export interface HomeIndexItem {
  label: string;
  href: string;
  meta: string;
}

/**
 * 首页站点索引（Hero 右侧 Index 列表）：各栏目入口 + 公告等辅助页面。
 * 只列“内容型”入口：Skills 面向 AI 读者，不进首屏索引（导航与栏目介绍里仍保留）；
 * 未配置链接的站外入口也不进索引；
 * 月报已是首屏主按钮的落点（`/monthly/`），索引里不再重复列同一地址。
 * 公告条数由公告数据算出来传进来，不在文案里手写（见 features/notice/data/notices.json）。
 */
const INDEX_EXCLUDED = ['/skills/', '/monthly/'];

export function getHomeIndex(noticeCount: number): readonly HomeIndexItem[] {
  return [
    ...HOME_SECTIONS.filter(
      (section) => section.href && !INDEX_EXCLUDED.includes(section.href),
    ).map((section) => ({
      label: section.label,
      href: section.href,
      meta: section.meta,
    })),
    { label: '公告', href: '/notice/', meta: `${noticeCount} 条` },
  ];
}
