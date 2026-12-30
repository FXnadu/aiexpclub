/**
 * 贡献者名单：从已发布的投稿里自动汇总。
 *
 * 构建时扫三个目录（月报、分享、项目），读每个文件元数据块里的 `author` 与 `avatar`，
 * 按署名去重后生成名单。署名就是文章页面上显示的名字，读者看到的一致；
 * 同一个人换署名会被当成两位，这是预期行为。
 *
 * 隐私：名单只含署名与可选头像，不包含邮箱、数据库 ID 等任何内部信息。
 * 没给头像时用昵称首字的圆圈（见 ContributorsPage）。
 */
import fs from 'node:fs';
import path from 'node:path';

import { validatePostDocument } from '@/shared/content/meta';

export interface Contributor {
  /** 署名，来自元数据 author */
  name: string;
  /** 头像地址；文章里的相对路径已按其目录解析成站内绝对路径 */
  avatar?: string;
}

interface Source {
  /** 文件完整路径 */
  file: string;
  /** 该文件在站点里的公开目录，用于解析相对头像路径 */
  publicDir: string;
}

function listSources(): Source[] {
  const root = process.cwd();
  const sources: Source[] = [];

  const monthlyDir = path.join(root, 'public', 'monthly');
  if (fs.existsSync(monthlyDir)) {
    for (const file of fs.readdirSync(monthlyDir)) {
      if (file.toLowerCase().endsWith('.html')) {
        sources.push({ file: path.join(monthlyDir, file), publicDir: '/monthly/' });
      }
    }
  }

  const sharesDir = path.join(root, 'public', 'shares');
  if (fs.existsSync(sharesDir)) {
    for (const file of fs.readdirSync(sharesDir)) {
      if (file.toLowerCase().endsWith('.html')) {
        sources.push({ file: path.join(sharesDir, file), publicDir: '/shares/' });
      }
    }
  }

  const projectsDir = path.join(root, 'public', 'projects');
  if (fs.existsSync(projectsDir)) {
    for (const entry of fs.readdirSync(projectsDir, { withFileTypes: true })) {
      if (entry.isDirectory()) {
        const index = path.join(projectsDir, entry.name, 'index.html');
        if (fs.existsSync(index)) {
          sources.push({ file: index, publicDir: `/projects/${entry.name}/` });
        }
      }
    }
  }

  return sources;
}

/** 把元数据里的头像字段解析成站内可访问的地址 */
function resolveAvatar(avatar: string | undefined, publicDir: string): string | undefined {
  if (!avatar) return undefined;
  if (/^data:/i.test(avatar)) return avatar;
  // 相对路径：去掉开头的 ./ ，拼到文章所在目录
  const relative = avatar.replace(/^\.\//, '');
  return `${publicDir}${relative}`;
}

/** 读出全部贡献者，按署名去重，按首次出现顺序。目录不存在就返回空数组。 */
export function getContributors(): readonly Contributor[] {
  const byName = new Map<string, Contributor>();

  for (const source of listSources()) {
    let meta;
    try {
      const html = fs.readFileSync(source.file, 'utf8');
      const result = validatePostDocument(html);
      if (!result.ok) continue;
      meta = result.value;
    } catch {
      continue;
    }

    const name = meta.author?.trim();
    if (!name) continue;

    const avatar = resolveAvatar(meta.avatar, source.publicDir);
    const existing = byName.get(name);
    // 同一署名出现多次：保留第一个给了头像的
    if (!existing || (!existing.avatar && avatar)) {
      byName.set(name, { name, avatar });
    }
  }

  return [...byName.values()];
}

/** 头像缺省时圆圈里的那个字：中文取首字，英文取首字母并大写 */
export function monogram(name: string): string {
  const first = Array.from(name.trim())[0] ?? '';
  return /^[a-z]$/i.test(first) ? first.toUpperCase() : first;
}
