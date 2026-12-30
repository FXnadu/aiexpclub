/**
 * 管理员账号管理（本地运行，直连托管库的 Data API）。
 *
 *   npm run admin:create <用户名>     新建账号，按提示设密码
 *   npm run admin:reset  <用户名>     重置密码
 *   npm run admin:list                列出账号（不含密码）
 *   npm run admin:disable <用户名>    停用（不能再登录）
 *   npm run admin:enable  <用户名>    恢复
 *
 * 需要 `.env.local` 里有 AEC_DATA_URL 和 AEC_DATA_SECRET_KEY
 * （控制台 → 存储 → PostgreSQL → aiexpclub_data → 凭证 里复制私钥 sk_...）。
 * 密码通过隐藏输入读取，不会进命令历史，也不会写进任何文件。
 */
import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

import { createClient } from '@edgeone/makers-pg';

import { hashPassword } from '../cloud-functions/_lib/password.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
try {
  process.loadEnvFile(path.join(root, '.env.local'));
} catch {
  console.warn('[admin] 没有 .env.local，按现有环境变量执行');
}

const url = process.env.AEC_DATA_URL;
const key = process.env.AEC_DATA_SECRET_KEY;
if (!url || !key) {
  console.error('[admin] 缺少 AEC_DATA_URL / AEC_DATA_SECRET_KEY，先写进 .env.local');
  process.exit(1);
}

const db = createClient(url, key);
const [action, ...rest] = process.argv.slice(2);
const username = (rest[0] ?? '').trim().toLowerCase();

async function mustRun(builder, what) {
  const { data, error } = await builder;
  if (error) {
    console.error(`[admin] ${what} 失败：${error.code ?? ''} ${error.message}`);
    process.exit(1);
  }
  return data;
}

async function promptPassword() {
  const rl = createInterface({ input: stdin, output: stdout });
  // 关掉回显，密码不显示在屏幕上
  const originalWrite = stdout.write.bind(stdout);
  stdout.write = () => true;
  const password = await rl.question('设置密码（至少 10 位）：');
  const again = await rl.question('再输一次：');
  stdout.write = originalWrite;
  rl.close();
  console.log();
  if (password.length < 10) {
    console.error('[admin] 密码太短，至少 10 位');
    process.exit(1);
  }
  if (password !== again) {
    console.error('[admin] 两次输入不一致');
    process.exit(1);
  }
  return password;
}

async function upsert(create) {
  if (!/^[a-z0-9_-]{3,32}$/.test(username)) {
    console.error('[admin] 用户名只能是 3～32 位小写字母、数字、_ 或 -');
    process.exit(1);
  }
  const existing = await mustRun(
    db.from('admins').select('username').eq('username', username).maybeSingle(),
    '查询',
  );
  if (existing && create) {
    console.error(`[admin] ${username} 已存在，要改密码用 npm run admin:reset ${username}`);
    process.exit(1);
  }
  if (!existing && !create) {
    console.error(`[admin] ${username} 不存在，用 npm run admin:create ${username} 新建`);
    process.exit(1);
  }
  const password = await promptPassword();
  const passwordHash = hashPassword(password);
  if (existing) {
    await mustRun(
      db
        .from('admins')
        .update({ password_hash: passwordHash, status: 'active' })
        .eq('username', username)
        .select('username'),
      '更新密码',
    );
    console.log(`[admin] ${username} 密码已重置`);
  } else {
    await mustRun(
      db
        .from('admins')
        .insert({ username, password_hash: passwordHash, role: 'admin' })
        .select('username'),
      '创建账号',
    );
    console.log(`[admin] 已创建 ${username}（角色 admin）`);
  }
}

async function setStatus(status) {
  const rows = await mustRun(
    db.from('admins').update({ status }).eq('username', username).select('username, status'),
    '更新状态',
  );
  if (!rows?.length) {
    console.error(`[admin] ${username} 不存在`);
    process.exit(1);
  }
  console.log(`[admin] ${username} 已${status === 'active' ? '恢复' : '停用'}`);
}

async function list() {
  const rows = await mustRun(
    db
      .from('admins')
      .select('username, role, status, created_at, last_login_at')
      .order('created_at'),
    '查询',
  );
  if (!rows?.length) {
    console.log('[admin] 还没有任何账号');
    return;
  }
  for (const row of rows) {
    const last = row.last_login_at
      ? new Date(row.last_login_at).toLocaleString('zh-CN')
      : '从未登录';
    console.log(`${row.username.padEnd(16)} ${row.role.padEnd(6)} ${row.status.padEnd(9)} ${last}`);
  }
}

switch (action) {
  case 'create':
    await upsert(true);
    break;
  case 'reset':
    await upsert(false);
    break;
  case 'disable':
    await setStatus('disabled');
    break;
  case 'enable':
    await setStatus('active');
    break;
  case 'list':
    await list();
    break;
  default:
    console.log(
      '用法：npm run admin:<create|reset|disable|enable> <用户名>  |  npm run admin:list',
    );
    process.exit(1);
}
