/**
 * 维护组名单：`data/maintainers.json` 里手写，加人只加一行，不用改模板。
 *
 * 与「贡献者」的区别：
 * - 维护组是**身份**，由人决定、写在这份 JSON 里（写月报、做实测、维护站点的人）；
 * - 贡献者是**产出**，构建时从已发布月报与成员项目的署名自动汇总（见 `contributors.ts`）。
 *
 * 字段：
 * - `name` 必填，显示用昵称；
 * - `avatar` 可选，站内绝对路径或 base64（外链头像以后没了就是死图，所以按站内规矩来）；
 * - `role` 可选，这个人在维护组里干什么，例如「网站运维」，一句话不要长；
 * - `url` 可选，他自己网站的主页，`https://` 开头；有就让昵称变成链接（新开标签页）；
 * - `shape` 可选，头像形状，`circle`（默认）或 `square`；人像照片一般是圆，
 *   品牌标识、方形图标用方。
 * 写坏了不会让构建失败，只会在日志里打警告并跳过那一条（`role` / `url` / `shape` 坏了只丢这个字段）。
 */
import raw from '../data/maintainers.json';

/** 头像形状：圆是默认，方给品牌标识或方形构图 */
export type AvatarShape = 'circle' | 'square';

export interface Maintainer {
  name: string;
  avatar?: string;
  role?: string;
  url?: string;
  shape?: AvatarShape;
}

const source = 'src/features/contributors/data/maintainers.json';

const list = (raw as { maintainers?: unknown }).maintainers;
const entries = Array.isArray(list) ? list : [];

/** 只认 http(s) 绝对地址：写 `example.com` 这种半截的会拼到本站路径下面，点了 404 */
const URL_PATTERN = /^https?:\/\/[^\s]+$/i;

const maintainers: Maintainer[] = entries.flatMap((entry, index) => {
  const record = (entry ?? {}) as Record<string, unknown>;
  const at = `${source} 第 ${index + 1} 条`;

  const name = typeof record.name === 'string' ? record.name.trim() : '';
  if (!name) {
    console.warn(`contributors: ${at} 缺少 name，已跳过`);
    return [];
  }

  const avatar =
    typeof record.avatar === 'string' && record.avatar.trim() ? record.avatar.trim() : undefined;
  const role =
    typeof record.role === 'string' && record.role.trim() ? record.role.trim() : undefined;

  let url: string | undefined;
  if (typeof record.url === 'string' && record.url.trim()) {
    const candidate = record.url.trim();
    if (URL_PATTERN.test(candidate)) {
      url = candidate;
    } else {
      console.warn(`contributors: ${at}（${name}）的 url「${candidate}」不是 http(s) 地址，已忽略`);
    }
  }

  let shape: AvatarShape | undefined;
  if (typeof record.shape === 'string' && record.shape.trim()) {
    const candidate = record.shape.trim();
    if (candidate === 'circle' || candidate === 'square') {
      shape = candidate;
    } else {
      console.warn(
        `contributors: ${at}（${name}）的 shape「${candidate}」只能写 circle 或 square，已忽略`,
      );
    }
  }

  return [{ name, avatar, role, url, shape }];
});

/** 读出维护组名单，保持 JSON 里的顺序。 */
export function getMaintainers(): readonly Maintainer[] {
  return maintainers;
}
