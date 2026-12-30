-- 投稿流程简化：邮箱直接投稿、申请与投稿一次完成
-- 幂等：create or replace / alter table if not exists，重复执行安全。

-- 成员表：记录最近一次投稿/申请时间，用于限制未通过成员的刷屏
alter table members add column if not exists last_submit_at timestamptz;

-- 投稿表：记录原始上传格式。html 单文件；zip 压缩包（后台可下载，发布时服务端解压）
alter table submissions add column if not exists package_format text not null default 'html';
alter table submissions add column if not exists original_name text not null default '';

-- 配额改为按成员状态区分：
--   未通过（pending）成员：待审队列里只允许 1 份（daily 仍按 24h 计算，但前端会提示）
--   已通过（active）成员：24h 内 5 份、待审 3 份
create or replace function submission_quota(p_member_id text)
returns table (daily bigint, pending bigint, is_active boolean)
language sql
stable
as $$
  select
    (select count(*) from submissions
      where member_id = p_member_id and created_at > now() - interval '24 hours'),
    (select count(*) from submissions
      where member_id = p_member_id and status in ('pending', 'validated')),
    (select status = 'active' from members where id = p_member_id);
$$;

-- 后台一次审核：同时激活成员并标记投稿已通过。
-- 返回被更新的投稿 id；状态不是 validated 就返回空，调用方据此判断。
create or replace function approve_with_member(
  p_submission_id text,
  p_reviewer text
)
returns table (id text, member_id text)
language sql
as $$
  with activated as (
    update members
       set status = 'active', activated_at = coalesce(activated_at, now())
     where id = (select member_id from submissions where id = p_submission_id)
       and status = 'pending'
    returning id
  )
  update submissions
     set status = 'approved', reviewed_by = p_reviewer, reviewed_at = now()
   where id = p_submission_id
     and status = 'validated'
  returning submissions.id, submissions.member_id;
$$;
