-- 管理员账号表：后台从「共用一个 ADMIN_TOKEN」改成「每人一个账号」。
-- 密码只存 scrypt 哈希；role 先只有 admin，以后要加「只能审核不能发布」时不用改表。

create table if not exists admins (
  username      text primary key,
  password_hash text not null,
  role          text not null default 'admin',
  status        text not null default 'active', -- active | disabled
  created_at    timestamptz not null default now(),
  last_login_at timestamptz
);

-- 登录失败计数：按用户名 + IP 记，防暴力猜密码。
-- 单请求单语句，所以用 upsert 语义的函数来累加（见 0004_admin_functions.sql）。
create table if not exists admin_login_attempts (
  key        text primary key, -- `${username}|${ip}`
  count      int not null default 0,
  first_try  timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
