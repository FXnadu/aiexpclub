/**
 * 维护组名单：`data/maintainers.json` 里手写，加人只加一行，不用改模板。
 *
 * 与「贡献者」的区别：
 * - 维护组是**身份**，由人决定、写在这份 JSON 里（写月报、做实测、维护站点的人）；
 * - 贡献者是**产出**，构建时从已发布月报与成员项目的署名自动汇总（见 `contributors.ts`）。
 *
 * 字段：`name` 必填（显示用昵称）；`avatar` 可选，站内绝对路径或 base64
 * （名单页会原样当图片地址用，外链头像以后没了就是死图，所以按站内规矩来）。
 * 写坏了不会让构建失败，只会在日志里打警告并跳过那一条。
 */
import raw from '../data/maintainers.json';

export interface Maintainer {
  name: string;
  avatar?: string;
}

const source = 'src/features/contributors/data/maintainers.json';

const list = (raw as { maintainers?: unknown }).maintainers;
const entries = Array.isArray(list) ? list : [];

const maintainers: Maintainer[] = entries.flatMap((entry, index) => {
  const record = (entry ?? {}) as Record<string, unknown>;
  const name = typeof record.name === 'string' ? record.name.trim() : '';
  if (!name) {
    console.warn(`contributors: ${source} 第 ${index + 1} 条缺少 name，已跳过`);
    return [];
  }
  const avatar =
    typeof record.avatar === 'string' && record.avatar.trim() ? record.avatar.trim() : undefined;
  return [{ name, avatar }];
});

/** 读出维护组名单，保持 JSON 里的顺序。 */
export function getMaintainers(): readonly Maintainer[] {
  return maintainers;
}
