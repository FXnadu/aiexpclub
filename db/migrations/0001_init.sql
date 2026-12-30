-- AIExpClub 投稿链路数据库结构（PostgreSQL）
-- 在 EdgeOne 的 PgSQL 里执行一次即可；后续加列用 alter table 演进。
--
-- 三张表各管一件事：
--   members     身份（邮箱 + 长期密钥哈希），不用邮箱做主键，换邮箱不影响历史归属
--   submissions 投稿（元数据、状态流转、发布到哪个路径）
--   mail_outbox 待发邮件（唯一键保证同一件事只发一封）

create table if not exists members (
  id           text primary key,                      -- m_xxx，服务端生成
  email        text not null unique,                  -- 小写
  name         text not null default '',
  key_hash     text,                                  -- sha256(member_key)，永存明文
  status       text not null default 'pending',       -- pending | active | left
  created_at   timestamptz not null default now(),
  activated_at timestamptz
);

create table if not exists submissions (
  id             text primary key,                    -- s_xxx，服务端生成，不用用户文件名
  member_id      text not null references members (id),
  kind           text not null default 'monthly',     -- monthly | project | share
  meta           jsonb not null default '{}'::jsonb,  -- 校验通过后的标准元数据
  sha256         text not null default '',            -- 文件内容哈希，用于识别重复投稿
  storage_key    text not null,                       -- Blob 里的路径
  status         text not null default 'pending',
                 -- pending 已申请上传 | validated 校验通过 | approved 审核通过
                 -- rejected 已驳回 | published 已发布 | abandoned 超时未上传已清理
  revision_of    text references submissions (id),    -- 修订版指向原稿
  published_path text,                                -- 例如 /monthly/monthly-001.html
  reject_reason  text,
  validated_at   timestamptz,
  created_at     timestamptz not null default now(),
  reviewed_by    text,
  reviewed_at    timestamptz
);

create index if not exists submissions_status_idx on submissions (status, created_at desc);
create index if not exists submissions_member_idx on submissions (member_id, created_at desc);
create index if not exists submissions_sha_idx on submissions (sha256);
create index if not exists submissions_issue_idx on submissions ((meta ->> 'issue'));

create table if not exists mail_outbox (
  id          bigserial primary key,
  dedupe_key  text not null unique,   -- activation:m_xxx:2026-12-30 / receipt:s_xxx:ok / published:s_xxx
  to_email    text not null,
  subject     text not null,
  body        text not null,
  status      text not null default 'queued', -- queued | sending | sent | failed
  attempts    int not null default 0,
  claimed_at  timestamptz,
  sent_at     timestamptz,
  last_error  text,
  created_at  timestamptz not null default now()
);

create index if not exists mail_outbox_status_idx on mail_outbox (status, id);
