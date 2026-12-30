/**
 * 发布：把审过的 HTML 写进仓库，让 GitHub Actions 跑门禁后由 Pages 部署。
 * 发布动作 = 一次 commit，回滚 = git revert，不需要动数据库。
 */
import { Buffer } from 'node:buffer';

import { env, optional } from './env.js';

function headers() {
  return {
    Authorization: `Bearer ${env('GITHUB_TOKEN')}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'aiexpclub-publisher',
  };
}

export async function commitFile({ path, content, message }) {
  const repo = env('GITHUB_REPO');
  const branch = optional('GITHUB_BRANCH') || 'main';
  const endpoint = `https://api.github.com/repos/${repo}/contents/${encodeURI(path)}`;

  // 文件已存在时必须带上 sha，否则 API 会拒绝更新
  const existing = await fetch(`${endpoint}?ref=${encodeURIComponent(branch)}`, {
    headers: headers(),
  });
  let sha;
  if (existing.ok) {
    const data = await existing.json();
    sha = data.sha;
  } else if (existing.status !== 404) {
    throw new Error(`读取仓库文件失败：HTTP ${existing.status} ${await existing.text()}`);
  }

  const response = await fetch(endpoint, {
    method: 'PUT',
    headers: { ...headers(), 'Content-Type': 'application/json' },
    body: JSON.stringify({
      message,
      content: Buffer.from(content, 'utf8').toString('base64'),
      branch,
      ...(sha ? { sha } : {}),
    }),
  });

  if (!response.ok) {
    throw new Error(`提交失败：HTTP ${response.status} ${await response.text()}`);
  }

  const data = await response.json();
  return { commit: data.commit?.sha, htmlUrl: data.content?.html_url };
}
