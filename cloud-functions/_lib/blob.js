/**
 * Blob 存储：只存投稿的 HTML 原文。
 *
 * 两个来自官方文档的关键事实（决定了下面的写法）：
 * 1. **命名空间不用提前建**：第一次调用 `getStore('aiexpclub')` 时平台会自动创建，
 *    控制台里只能只读浏览。所以上线后触发一次真实请求，命名空间就出现了。
 * 2. **预签名 URL 与 Content-Type 严格绑定**：签发时传了 contentType，客户端 PUT 必须带
 *    完全相同的头，否则 403。前端不要自己猜 `file.type`，用它返回的那个字符串。
 *
 * 生产走 Blob（强一致读），本地走 `LOCAL_BLOB_DIR` 落磁盘，方便在 Windows 上跑通全链路。
 */
import fs from 'node:fs/promises';
import path from 'node:path';

import { env, isLocalBlob, optional } from './env.js';

const storeName = () => optional('BLOB_STORE') || 'aiexpclub';
export const HTML_CONTENT_TYPE = 'text/html; charset=utf-8';

let store = null;

async function edgeStore() {
  if (store) return store;
  const mod = await import('@edgeone/pages-blob');
  store = mod.getStore({ name: storeName(), consistency: 'strong' });
  return store;
}

/** 投稿文件的 Key：按日期分目录，过期内容可以整段前缀清理。 */
export function pendingKey(id, date = new Date()) {
  const day = new Date(date).toISOString().slice(0, 10);
  return `pending/${day}/${id}/page.html`;
}

/** 压缩包的 Key：与 HTML 分开，方便后台按后缀识别 */
export function pendingZipKey(id, date = new Date()) {
  const day = new Date(date).toISOString().slice(0, 10);
  return `pending/${day}/${id}/package.zip`;
}

export const ZIP_CONTENT_TYPE = 'application/zip';
export const BINARY_CONTENT_TYPE = 'application/octet-stream';

const localRoot = () => env('LOCAL_BLOB_DIR');

function localPath(key) {
  // key 全部由服务端生成，不含 `..`；这里再兜一次底
  if (key.includes('..')) throw new Error(`非法 key: ${key}`);
  return path.join(localRoot(), key.split('/').join(path.sep));
}

export async function putText(key, value) {
  if (isLocalBlob()) {
    const target = localPath(key);
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, value, 'utf8');
    return;
  }
  await (await edgeStore()).set(key, value, { cacheControl: 'no-store' });
}

export async function getText(key) {
  if (isLocalBlob()) {
    try {
      return await fs.readFile(localPath(key), 'utf8');
    } catch {
      return null;
    }
  }
  return (await edgeStore()).get(key, { type: 'text', consistency: 'strong' });
}

export async function getBinary(key) {
  if (isLocalBlob()) {
    try {
      return await fs.readFile(localPath(key));
    } catch {
      return null;
    }
  }
  return (await edgeStore()).get(key, { type: 'arrayBuffer', consistency: 'strong' });
}

/** 二进制写入（压缩包）。本地落盘；线上 Blob 的 set 接受 ArrayBuffer / Buffer */
export async function putBinary(key, data) {
  if (isLocalBlob()) {
    const target = localPath(key);
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, data);
    return;
  }
  await (await edgeStore()).set(key, data, { cacheControl: 'no-store' });
}

export async function remove(key) {
  if (isLocalBlob()) {
    await fs.rm(localPath(key), { force: true });
    return;
  }
  await (await edgeStore()).delete(key);
}

/** 列出某个前缀下的对象 Key，用于清理遗留文件。 */
export async function listKeys(prefix) {
  if (isLocalBlob()) {
    const dir = localPath(prefix.replace(/\/+$/, ''));
    const found = [];
    async function walk(current, relative) {
      let entries;
      try {
        entries = await fs.readdir(current, { withFileTypes: true });
      } catch {
        return;
      }
      for (const entry of entries) {
        const next = path.join(current, entry.name);
        const key = `${relative}/${entry.name}`;
        if (entry.isDirectory()) await walk(next, key);
        else found.push(key);
      }
    }
    await walk(dir, prefix.replace(/\/+$/, ''));
    return found;
  }
  const { blobs } = await (await edgeStore()).list({ prefix, consistency: 'strong' });
  return blobs.map((blob) => blob.key);
}

/**
 * 生成预签名 PUT 地址；本地模式返回 null，前端改走 base64 提交。
 * 返回的 `contentType` 前端必须原样带上，否则上传会 403。
 */
export async function createUploadUrl(key, contentType = HTML_CONTENT_TYPE, expireSeconds = 900) {
  if (isLocalBlob()) return null;
  const result = await (
    await edgeStore()
  ).createUploadUrl(key, {
    contentType,
    expireSeconds,
  });
  return { ...result, contentType };
}

/** 诊断用：确认命名空间是否已自动创建。 */
export async function listStores() {
  if (isLocalBlob()) return [{ name: `${storeName()}(local)` }];
  const mod = await import('@edgeone/pages-blob');
  const { stores } = await mod.listStores();
  return stores;
}
