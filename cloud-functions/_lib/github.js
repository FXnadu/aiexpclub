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

/**
 * 一次 commit 写入多个文件（项目类：index.html + 素材）。
 * 走 Git Data API：取分支 head → 建 blobs → 建 tree → 建 commit → 更新 ref。
 * 任意一步失败都不会留下半截提交，仓库状态是原子的。
 *
 * @param files `[{ path, content }]`，content 为字符串或 Buffer
 */
export async function commitFiles({ files, message }) {
  const repo = env('GITHUB_REPO');
  const branch = optional('GITHUB_BRANCH') || 'main';
  const api = `https://api.github.com/repos/${repo}`;

  async function call(pathname, init = {}) {
    const response = await fetch(`${api}${pathname}`, {
      ...init,
      headers: { ...headers(), ...(init.body ? { 'Content-Type': 'application/json' } : {}) },
    });
    if (!response.ok) {
      throw new Error(`GitHub ${pathname} 失败：HTTP ${response.status} ${await response.text()}`);
    }
    return response.json();
  }

  // 1. 分支当前 commit
  const ref = await call(`/git/ref/heads/${encodeURIComponent(branch)}`);
  const baseCommitSha = ref.object?.sha;
  if (!baseCommitSha) throw new Error(`读不到分支 ${branch} 的 commit`);

  const baseCommit = await call(`/git/commits/${baseCommitSha}`);
  const baseTreeSha = baseCommit.tree?.sha;

  // 2. 每个文件建一个 blob
  const tree = [];
  for (const file of files) {
    const blob = await call('/git/blobs', {
      method: 'POST',
      body: JSON.stringify({
        content: Buffer.isBuffer(file.content)
          ? file.content.toString('base64')
          : Buffer.from(file.content, 'utf8').toString('base64'),
        encoding: 'base64',
      }),
    });
    tree.push({ path: file.path, mode: '100644', type: 'blob', sha: blob.sha });
  }

  // 3. 基于当前 tree 建新 tree，再 commit 并推进分支
  const newTree = await call('/git/trees', {
    method: 'POST',
    body: JSON.stringify({ base_tree: baseTreeSha, tree }),
  });
  const newCommit = await call('/git/commits', {
    method: 'POST',
    body: JSON.stringify({
      message,
      tree: newTree.sha,
      parents: [baseCommitSha],
    }),
  });
  await call(`/git/refs/heads/${encodeURIComponent(branch)}`, {
    method: 'PATCH',
    body: JSON.stringify({ sha: newCommit.sha }),
  });

  return { commit: newCommit.sha };
}
