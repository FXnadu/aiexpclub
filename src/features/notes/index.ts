/**
 * 迁移遗留目录（已废弃）。
 *
 * 原来的「漫游手记」改名成「社群月报」后，实现在 `src/features/monthly/`，
 * 路由改为 `src/pages/monthly.astro`，这里不再有任何代码。
 *
 * 之所以还留一个空的 index.ts，是因为当前环境策略禁止删除目录（项目根的
 * Everyone:Deny DeleteSubdirectoriesAndFiles），架构检查会把这枚空目录报成
 * 「feature 缺少公共入口」。可以删掉整个 `src/features/notes/` 之后，把这个文件一并去掉。
 */
export {};
