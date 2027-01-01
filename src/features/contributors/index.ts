/**
 * contributors（贡献者）功能的公共出口。
 * 外部代码（路由）只从这里导入，不直接引用 components/ 内部文件。
 */
export { default as ContributorsPage } from './components/ContributorsPage.astro';
export { getContributors, type Contributor } from './lib/contributors';
export { getMaintainers, type Maintainer } from './lib/maintainers';
