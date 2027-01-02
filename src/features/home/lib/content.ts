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
  /** 内容还没出：首屏索引与栏目介绍里都不当作链接，后面跟一句小字说明 */
  locked?: boolean;
  /** 锁住时右侧那行字，比如「筹备中」「筹划中」；不写就用首屏那句通用的 */
  lockedNote?: string;
}

type SectionDetail = Pick<HomeSection, 'meta' | 'description' | 'cta'> & {
  locked?: boolean;
  lockedNote?: string;
};

/** 首屏文案：Hero 的描述与按钮都在这里，改字不用动模板 */
export const HOME_HERO_COPY = {
  desc: '开放、免费、非盈利的 AI 探索俱乐部。社群月报、成员项目与 ima 知识库都在这里。',
  joinCta: '加入俱乐部',
  joinHref: '/join/',
  /** 次要按钮：EEEEE 理念页，最后一个 E 用强调色（模板里拆分渲染） */
  eeeeeCta: 'EEEEE',
  eeeeeHref: '/eeeee/',
  /** 内容还没出的栏目，索引里名字后面跟的小字 */
  lockedNote: '筹备中',
} as const;

/**
 * 站内栏目的标题与地址来自全站主导航；这里只补首页自己的数量与文案，
 * 序号按主导航顺序自动生成，栏目增删后不用再手工改编号。
 * 新增或改名主导航时，如果首页缺少对应详情会在构建期直接报错。
 * 注：`/yearbook/`（模型年鉴）已暂时从主导航下线，详情先留在下表，恢复时把导航项加回 site.ts 即可。
 * 注：ima 知识库不再自建页面，改为站外入口，见下方 EXTERNAL_SECTIONS。
 */
const SECTION_DETAILS: Record<string, SectionDetail> = {
  '/monthly/': {
    meta: '每月一期',
    description: '每月把群里的讨论、经验与踩坑合订成一篇，攒够就发。',
    cta: '读最新一期',
    // 第一期还没出：首屏索引与栏目介绍都先锁住，按月报真正攒够后再放开
    locked: true,
    lockedNote: '筹备中',
  },
  '/projects/': {
    meta: '陆续更新',
    description:
      '成员用 AI 做的东西都可以收录：网站、软件、游戏、小工具，什么形态都行。收录只需要一个 HTML 介绍页。',
    cta: '查看项目',
  },
  '/yearbook/': {
    meta: '2025',
    description: '按年份整理的模型档案：能力、成本、适用场景与实测笔记。',
    cta: '翻阅年鉴',
  },
  // `/skills/` 与模型年鉴一样已从主导航下线：页面还在，只能凭链接直接访问。
  // 详情先留在下表，恢复导航入口时把对应项加回 site.ts 的 nav 即可。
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
 * 知识库（含成员分享：羊毛、工具、别人的 PPT）都收在 ima 知识库里，链接写在
 * siteConfig.external.imaKnowledge；留空时这一行仍会显示，但不可点击，文案提示链接待补。
 */
const EXTERNAL_SECTIONS: HomeSection[] = [
  {
    label: 'ima 知识库',
    href: siteConfig.external.imaKnowledge,
    number: String(siteConfig.nav.length + 1).padStart(2, '0'),
    meta: '站外入口',
    description:
      '共读攒下的笔记、论文拆解、工具用法，还有成员分享的羊毛与 PPT，都放在 ima 知识库里。',
    cta: '打开 ima 知识库',
    external: true,
    // 知识库还没对外开放：先锁住，链接照旧留着，放开时删掉 locked 即可
    locked: true,
    lockedNote: '筹划中',
  },
];

export const HOME_SECTIONS: readonly HomeSection[] = [...NAV_SECTIONS, ...EXTERNAL_SECTIONS];

export interface HomeIndexItem {
  label: string;
  href: string;
  meta: string;
  /** 站外入口：新窗口打开，并带 noopener */
  external?: boolean;
  /** 内容还没出：渲染成不可点的行，名字后面跟一句「筹备中」 */
  locked?: boolean;
}

/**
 * 首页站点索引（Hero 右侧 Index 列表）：各栏目入口 + 公告等辅助页面。
 * 只列“内容型”入口：Skills 面向 AI 读者且已不暴露入口，不进索引；
 * 站外入口里只有模型年鉴进索引（标明仍在完善），ima 知识库放在下方「栏目介绍」；
 * 首屏两个按钮（加入俱乐部 / EEEEE）也不在索引里重复列；
 * 公告条数由公告数据算出来传进来，不在文案里手写（见 features/notice/data/notices.json）。
 */
const INDEX_EXCLUDED = ['/skills/'];

/** 索引里额外的站外入口：不在主导航，但值得从首屏直达 */
const INDEX_EXTRAS: readonly HomeIndexItem[] = [
  {
    label: '模型年鉴',
    href: siteConfig.external.modelYearbook,
    meta: '完善中',
    external: true,
  },
];

export function getHomeIndex(noticeCount: number): readonly HomeIndexItem[] {
  return [
    ...HOME_SECTIONS.filter(
      (section) => section.href && !section.external && !INDEX_EXCLUDED.includes(section.href),
    ).map((section) => ({
      label: section.label,
      href: section.href,
      meta: section.meta,
      locked: section.locked,
    })),
    ...INDEX_EXTRAS,
    { label: '公告', href: '/notice/', meta: `${noticeCount} 条` },
  ];
}
