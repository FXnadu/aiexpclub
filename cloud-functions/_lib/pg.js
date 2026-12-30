/**
 * Postgres 连接。
 *
 * Serverless 环境最大的坑是连接数：每次冷启动都建一条连接会把实例打满。
 * 所以这里全局只建一个池、`max` 压到很小、空闲连接快速回收，
 * 并在连接串上优先使用服务商给的 pooler 端点（transaction 模式）。
 */
import pg from 'pg';

import { env, optional } from './env.js';

const { Pool } = pg;

let pool = null;

export function getPool() {
  if (pool) return pool;

  pool = new Pool({
    connectionString: env('DATABASE_URL'),
    max: Number(optional('PG_POOL_MAX') || 3),
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 5_000,
    allowExitOnIdle: true,
    ssl: optional('PG_NO_SSL') === '1' ? false : { rejectUnauthorized: false },
  });

  pool.on('error', (error) => {
    console.error('pg: 空闲连接报错', error);
  });

  return pool;
}

export function query(text, params) {
  return getPool().query(text, params);
}

export async function withTransaction(handler) {
  const client = await getPool().connect();
  try {
    await client.query('begin');
    const result = await handler(client);
    await client.query('commit');
    return result;
  } catch (error) {
    try {
      await client.query('rollback');
    } catch {
      /* 回滚失败就让连接自然销毁 */
    }
    throw error;
  } finally {
    client.release();
  }
}
