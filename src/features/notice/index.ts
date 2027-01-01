/**
 * notice 功能的公共出口。
 * 外部代码（路由、其他功能）只从这里导入，不直接引用 components/ 内部文件。
 */
export { default as NoticePage } from './components/NoticePage.astro';
export { getNotices, getNoticeCount, type Notice } from './lib/notices';
