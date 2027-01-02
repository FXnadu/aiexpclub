import { siteConfig } from '@/shared/config/site';
import type { JsonLdNode } from '@/shared/seo';
import { CHANNELS } from './channels';

/** 把某个入群入口的可见文案拼成一句说明：备注 / 群号 + 补充说明。 */
function channelDescription(channel: (typeof CHANNELS)[number]): string {
  const head = channel.copy ? `${channel.note} ${channel.copy}` : channel.note;
  return `${head}${channel.after ?? ''}`;
}

/** 加入俱乐部页的 ItemList 结构化数据，对应页面上可见的四个入口。 */
export function joinChannelsListNode(siteUrl: string = siteConfig.url): JsonLdNode {
  const site = new URL(siteUrl);
  const joinUrl = new URL('/join/', site).toString();

  return {
    '@type': 'ItemList',
    '@id': `${joinUrl}#channels`,
    name: '加入 AIExpClub 的方式',
    numberOfItems: CHANNELS.length,
    itemListElement: CHANNELS.map((channel, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: channel.label,
      description: channelDescription(channel),
      ...(channel.src ? { image: new URL(channel.src, site).toString() } : {}),
    })),
  };
}
