/**
 * 成员项目数据源。
 * 目前还没有正式录入的项目，先留空数组；补充数据后成员项目页会自动渲染卡片。
 */
export interface Project {
  /** 项目名称 */
  title: string;
  /** 一句话简介 */
  summary: string;
  /** 发起人 / 参与成员 */
  owner?: string;
  /** 状态标签，例如「进行中」「已归档」 */
  status?: string;
  /** 项目详情或仓库链接 */
  href?: string;
}

export const projects: Project[] = [];
