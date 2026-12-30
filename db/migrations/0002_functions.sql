-- 数据访问走 EdgeOne 托管 PostgreSQL 的 Data API（单请求单语句、无事务），
-- 所以带多步语义的操作全部写成 SQL 函数，由 cloud-functions/_lib/db.js 通过 rpc 调用。
-- 全部幂等：create or replace，重复执行安全。

-- 每人配额：24 小时内提交数 + 当前待审数
create or replace function submission_quota(p_member_id text)
returns table (daily bigint, pending bigint)
language sql
stable
as $$
  select
    count(*) filter (where created_at > now() - interval '24 hours'),
    count(*) filter (where status in ('pending', 'validated'))
  from submissions
  where member_id = p_member_id;
$$;

-- 同一期号是否已发布（排除自己）
create or replace function published_by_issue(p_issue text, p_exclude_id text)
returns table (id text)
language sql
stable
as $$
  select s.id
  from submissions s
  where s.status = 'published'
    and s.meta ->> 'issue' = p_issue
    and s.id <> p_exclude_id
  limit 1;
$$;

-- 入队：dedupe_key 冲突就不重复写
create or replace function enqueue_mail(
  p_dedupe_key text,
  p_to text,
  p_subject text,
  p_body text
)
returns void
language sql
as $$
  insert into mail_outbox (dedupe_key, to_email, subject, body)
  values (p_dedupe_key, p_to, p_subject, p_body)
  on conflict (dedupe_key) do nothing;
$$;

-- 发信机领取：跳过被其他实例锁住的行，保证一封信只被一个人拿走
create or replace function claim_mail()
returns table (id bigint, to_email text, subject text, body text, attempts int)
language sql
as $$
  update mail_outbox
     set status = 'sending', claimed_at = now(), attempts = attempts + 1
   where id = (
     select c.id from mail_outbox c
      where c.status = 'queued'
         or (c.status = 'sending' and c.claimed_at < now() - interval '10 minutes')
      order by c.id
      limit 1
      for update skip locked
   )
  returning mail_outbox.id, mail_outbox.to_email, mail_outbox.subject, mail_outbox.body, mail_outbox.attempts;
$$;

-- 发信失败：三次都没发出去就标 failed，否则放回队列
create or replace function fail_mail(p_id bigint, p_error text)
returns table (status text, attempts int)
language sql
as $$
  update mail_outbox
     set status = case when attempts >= 3 then 'failed' else 'queued' end,
         claimed_at = null,
         last_error = p_error
   where id = p_id
  returning mail_outbox.status, mail_outbox.attempts;
$$;

-- 清理：找出超时还没上传完成的投稿
create or replace function stale_submissions(p_days int)
returns table (id text, storage_key text)
language sql
stable
as $$
  select s.id, s.storage_key
  from submissions s
  where s.status = 'pending'
    and s.created_at < now() - make_interval(days => p_days)
  limit 200;
$$;
