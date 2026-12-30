/**
 * 投稿链路的前端 API 客户端。
 *
 * 只被页面里的 `<script>` 使用（浏览器端），负责三件事：
 * - 身份：cookie 会话（被人从邮件点回来时种下）或更长期的投稿密钥 `mk_...`
 * - 上传：`sign → PUT → complete` 三步，预签名直传失败时退回 multipart
 * - 查询：我的投稿列表、管理员队列、预览正文
 *
 * 约定：所有失败都抛 `ApiError`，调用方统一 `catch` 后展示 `message` 与 `issues`。
 * 服务端契约见 docs/submission-pipeline.md，改动时两边一起改。
 */
import type { MetaIssue, PostMeta } from '@/shared/content/meta';

/** 长期投稿密钥的本地存储键：清了浏览器就少了「不用等邮件」的能力 */
const MEMBER_KEY_STORAGE = 'aiexpclub.member-key';
/** 管理员令牌只放 sessionStorage：关掉标签页就失效，不长期落盘 */
const ADMIN_TOKEN_STORAGE = 'aiexpclub.admin-token';

export type SubmissionStatus =
  'pending' | 'validated' | 'approved' | 'rejected' | 'published' | 'abandoned';

export interface MemberInfo {
  id: string;
  name: string;
  email: string;
  status: 'pending' | 'active' | 'left';
}

export interface MeResult {
  role: 'member' | 'admin';
  member: MemberInfo | null;
}

export interface SubmissionRow {
  id: string;
  member_id: string;
  kind: string;
  meta: PostMeta & { lastIssues?: MetaIssue[] };
  status: SubmissionStatus;
  published_path: string | null;
  reject_reason: string | null;
  created_at: string;
  /** html 单文件 / zip 压缩包 */
  package_format?: 'html' | 'zip';
  original_name?: string;
  /** 列表接口附带的短期预览地址（1 小时），可直接给 iframe 用 */
  previewUrl?: string;
}

export interface SignUploadOptions {
  /** 投稿类型，与元数据里的 kind 一致 */
  kind: 'share' | 'project';
  meta: PostMeta;
  sha256: string;
  /** html 单文件 / zip 压缩包（只用于项目） */
  format?: 'html' | 'zip';
  /** 未登录时必填：按邮箱找成员，没登记就建一条待审核记录 */
  email?: string;
  /** 新成员昵称，只在未登录且邮箱未登记时用 */
  name?: string;
  originalName?: string;
}

export interface SignUploadResult {
  submissionId: string;
  storageKey: string;
  /** 预签名直传地址；本地开发时为 null，改走 `completeWithJson` */
  uploadUrl: string | null;
  /** PUT 时必须原样带的 Content-Type，不一致会被 Blob 拒绝（403） */
  contentType: string | null;
  expiresAt: string | null;
  local: boolean;
  /** 本次投稿是否顺带创建了新的成员记录 */
  newMember?: boolean;
  /** 当前成员状态：pending 还没通过审核 / active 已通过 */
  memberStatus?: 'pending' | 'active';
}

export interface CompleteResult {
  submissionId: string;
  previewUrl: string | null;
  status: string;
  package?: 'html' | 'zip';
}

export interface ApproveResult {
  publishedPath: string;
  commit?: string;
}

/** 待发邮件：没有发信机时，管理员从这里把链接人工发出去 */
export interface OutboxMail {
  id: number;
  dedupe_key: string;
  /** 激活信 / 登录链接 / 投稿回执 / 发布通知 / 驳回通知 */
  kind: string;
  to_email: string;
  subject: string;
  body: string;
  status: 'queued' | 'sending' | 'sent' | 'failed';
  attempts: number;
  last_error: string | null;
  created_at: string;
}

export interface SimpleOk {
  ok: boolean;
  message?: string;
}

/** 服务端统一的失败结构：`{ ok:false, message, issues?, submissionId? }` */
export class ApiError extends Error {
  readonly status: number;
  readonly issues: MetaIssue[];
  readonly submissionId?: string;

  constructor(
    status: number,
    message: string,
    extra: { issues?: MetaIssue[]; submissionId?: string } = {},
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.issues = extra.issues ?? [];
    if (extra.submissionId) this.submissionId = extra.submissionId;
  }

  /** 没登录或令牌失效：页面据此切到身份面板 */
  get isUnauthorized(): boolean {
    return this.status === 401;
  }
}

function readStorage(storage: 'local' | 'session', key: string): string {
  try {
    const store = storage === 'local' ? window.localStorage : window.sessionStorage;
    return store.getItem(key)?.trim() ?? '';
  } catch {
    return '';
  }
}

function writeStorage(storage: 'local' | 'session', key: string, value: string): void {
  try {
    const store = storage === 'local' ? window.localStorage : window.sessionStorage;
    if (value) store.setItem(key, value);
    else store.removeItem(key);
  } catch {
    // 隐私模式下存储不可用：当作没填，不影响本次请求
  }
}

export function readMemberKey(): string {
  return readStorage('local', MEMBER_KEY_STORAGE);
}

export function saveMemberKey(value: string): void {
  writeStorage('local', MEMBER_KEY_STORAGE, value.trim());
}

export function clearMemberKey(): void {
  writeStorage('local', MEMBER_KEY_STORAGE, '');
}

export function readAdminToken(): string {
  return readStorage('session', ADMIN_TOKEN_STORAGE);
}

export function saveAdminToken(value: string): void {
  writeStorage('session', ADMIN_TOKEN_STORAGE, value.trim());
}

export function clearAdminToken(): void {
  writeStorage('session', ADMIN_TOKEN_STORAGE, '');
}

export interface AdminLoginResult {
  ok: boolean;
  username: string;
  role: string;
}

/** 管理员账号登录：成功后服务端种 HttpOnly cookie，之后请求自动带上 */
export async function adminLogin(username: string, password: string): Promise<AdminLoginResult> {
  return request<AdminLoginResult>('/api/admin/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
}

export async function adminLogout(): Promise<void> {
  await request<SimpleOk>('/api/admin/logout', { method: 'POST' });
  clearAdminToken();
}

interface RequestOptions {
  method?: string;
  body?: BodyInit | null;
  /** 显式令牌：管理员页面用 Bearer ADMIN_TOKEN，其余情况留空走 cookie / 投稿密钥 */
  token?: string;
  headers?: Record<string, string>;
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers = new Headers(options.headers);
  const token = options.token ?? readMemberKey();
  if (token) headers.set('Authorization', `Bearer ${token}`);

  let response: Response;
  try {
    response = await fetch(path, {
      method: options.method ?? 'GET',
      body: options.body ?? null,
      headers,
      // 会话在 HttpOnly cookie 里，必须带上同源凭证
      credentials: 'same-origin',
    });
  } catch {
    throw new ApiError(0, '请求没发出去，检查网络后再试一次');
  }

  const contentType = response.headers.get('content-type') ?? '';
  const payload = contentType.includes('application/json')
    ? ((await response.json().catch(() => null)) as {
        message?: string;
        issues?: MetaIssue[];
        submissionId?: string;
      } | null)
    : null;

  if (!response.ok) {
    throw new ApiError(response.status, payload?.message ?? `请求失败（${response.status}）`, {
      issues: payload?.issues,
      submissionId: payload?.submissionId,
    });
  }

  return (payload ?? ({} as T)) as T;
}

// ─── 身份 ───────────────────────────────────────────────────

export async function fetchMe(): Promise<MeResult> {
  return request<MeResult>('/api/me');
}

/** 投稿页用它判断邮箱是否已登记、账号是否已通过 */
export async function lookupMember(
  email: string,
): Promise<{ status: 'none' | 'pending' | 'active'; name?: string }> {
  return request<{ status: 'none' | 'pending' | 'active'; name?: string }>('/api/members/lookup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
}

/** 给已登记成员发登录链接（服务端对未登记邮箱也返回同样结果，避免被用来探测成员） */
export async function requestLoginLink(email: string): Promise<SimpleOk> {
  return request<SimpleOk>('/api/session', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
}

/** 申请成为成员：填昵称 + 邮箱，服务端发激活链接，激活后拿到长期投稿密钥 */
export async function requestJoin(name: string, email: string): Promise<SimpleOk> {
  return request<SimpleOk>('/api/members', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, email }),
  });
}

export async function logout(): Promise<void> {
  await request<SimpleOk>('/api/session/logout', { method: 'POST' });
  clearMemberKey();
}

// ─── 投稿 ───────────────────────────────────────────────────

export async function signUpload(options: SignUploadOptions): Promise<SignUploadResult> {
  return request<SignUploadResult>('/api/uploads/sign', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(options),
  });
}

/** 预签名直传：地址与 Content-Type 都来自 `signUpload` 的返回值，必须原样带上 */
export async function putToBlob(
  url: string,
  file: Blob,
  contentType: string,
  signal?: AbortSignal,
): Promise<void> {
  let response: Response;
  try {
    response = await fetch(url, {
      method: 'PUT',
      body: file,
      headers: { 'Content-Type': contentType },
      signal,
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw error;
    throw new ApiError(0, '直传失败（网络或跨域被拦）');
  }
  if (!response.ok) {
    throw new ApiError(response.status, `直传失败（${response.status}），换成分片上传再试`);
  }
}

/** 预签名不可用时的兜底：把文件塞进 multipart 交给函数写入 Blob（≤6MB body 上限） */
export async function completeWithForm(
  id: string,
  file: Blob,
  filename = 'page.html',
): Promise<CompleteResult> {
  const form = new FormData();
  form.set('file', file, filename);
  return request<CompleteResult>(`/api/uploads/${id}/complete`, { method: 'POST', body: form });
}

/** 本地开发没有预签名地址：直接把 HTML 文本交给函数落盘 */
export async function completeWithJson(id: string, html: string): Promise<CompleteResult> {
  return request<CompleteResult>(`/api/uploads/${id}/complete`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ html }),
  });
}

/** 本地开发：zip 走 base64 交给函数落盘 */
export async function completeWithZipJson(id: string, zip: Blob): Promise<CompleteResult> {
  const bytes = new Uint8Array(await zip.arrayBuffer());
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return request<CompleteResult>(`/api/uploads/${id}/complete`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ zipBase64: btoa(binary) }),
  });
}

/** 上传完成后服务端已经读过文件，这里只是「我已传完，请校验」 */
export async function completeUpload(id: string): Promise<CompleteResult> {
  return request<CompleteResult>(`/api/uploads/${id}/complete`, { method: 'POST' });
}

/** 管理员下载原始压缩包 */
export function adminPackageUrl(id: string): string {
  return `/api/admin/submissions/${id}/package`;
}

/** 管理员上传处理后的压缩包，替换原文件 */
export async function adminReplacePackage(token: string, id: string, zip: File): Promise<void> {
  const form = new FormData();
  form.set('file', zip, zip.name || 'package.zip');
  await request<SimpleOk>(`/api/admin/submissions/${id}/replace`, {
    method: 'POST',
    token,
    body: form,
  });
}

// ─── 查询 ───────────────────────────────────────────────────

export async function listSubmissions(status?: SubmissionStatus): Promise<SubmissionRow[]> {
  const query = status ? `?status=${encodeURIComponent(status)}` : '';
  const data = await request<{ submissions: SubmissionRow[] }>(`/api/submissions${query}`);
  return data.submissions ?? [];
}

export async function adminListSubmissions(
  token: string,
  status?: SubmissionStatus,
): Promise<SubmissionRow[]> {
  const query = status ? `?status=${encodeURIComponent(status)}` : '';
  const data = await request<{ submissions: SubmissionRow[] }>(`/api/submissions${query}`, {
    token,
  });
  return data.submissions ?? [];
}

export async function adminApprove(token: string, id: string): Promise<ApproveResult> {
  const result = await request<{ publishedPath: string; commit: string }>(
    `/api/admin/submissions/${id}/approve`,
    { method: 'POST', token },
  );
  return { publishedPath: result.publishedPath, commit: result.commit };
}

export async function adminReject(token: string, id: string, reason: string): Promise<void> {
  await request<SimpleOk>(`/api/admin/submissions/${id}/reject`, {
    method: 'POST',
    token,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ reason }),
  });
}

/** 待发邮件队列：没有邮箱服务商时，管理员在这里复制链接人工投递 */
export async function adminListOutbox(token: string, status = 'queued'): Promise<OutboxMail[]> {
  const data = await request<{ mails: OutboxMail[] }>(
    `/api/admin/outbox?status=${encodeURIComponent(status)}`,
    { token },
  );
  return data.mails ?? [];
}

export async function adminMarkOutboxSent(token: string, id: number): Promise<void> {
  await request<SimpleOk>(`/api/admin/outbox/${id}/sent`, { method: 'POST', token });
}

/** 读预览正文：管理员用 Bearer，成员用自己的 cookie。返回原始 HTML 交给 iframe 的 sandbox */
export async function fetchPreviewHtml(id: string, token = ''): Promise<string> {
  let response: Response;
  try {
    response = await fetch(`/api/preview/${id}`, {
      credentials: 'same-origin',
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    });
  } catch {
    throw new ApiError(0, '预览加载失败，检查网络');
  }
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as { message?: string } | null;
    throw new ApiError(response.status, payload?.message ?? `预览打不开（${response.status}）`);
  }
  return response.text();
}

/** 文件指纹：服务端用它拦重复投稿。非安全上下文（http）下 crypto.subtle 不可用，返回空串跳过 */
export async function sha256Hex(data: string | ArrayBuffer): Promise<string> {
  try {
    const buffer = await crypto.subtle.digest(
      'SHA-256',
      typeof data === 'string' ? new TextEncoder().encode(data) : data,
    );
    return Array.from(new Uint8Array(buffer))
      .map((byte) => byte.toString(16).padStart(2, '0'))
      .join('');
  } catch {
    return '';
  }
}
