-- 管理员登录相关函数。Data API 单请求单语句，所以累加/清零都写成函数。

-- 记一次登录失败；10 分钟窗口内累计。超过窗口就从头数。
create or replace function admin_login_failed(p_key text)
returns int
language sql
as $$
  insert into admin_login_attempts (key, count, first_try, updated_at)
  values (p_key, 1, now(), now())
  on conflict (key) do update
     set count = case
           when admin_login_attempts.first_try < now() - interval '10 minutes' then 1
           else admin_login_attempts.count + 1
         end,
         first_try = case
           when admin_login_attempts.first_try < now() - interval '10 minutes' then now()
           else admin_login_attempts.first_try
         end,
         updated_at = now()
  returning count;
$$;

-- 查某个 key 当前窗口内失败了几次（超过窗口算 0）
create or replace function admin_login_count(p_key text)
returns int
language sql
stable
as $$
  select case
    when first_try < now() - interval '10 minutes' then 0
    else count
  end
  from admin_login_attempts
  where key = p_key;
$$;

-- 登录成功后清零
create or replace function admin_login_clear(p_key text)
returns void
language sql
as $$
  delete from admin_login_attempts where key = p_key;
$$;

-- 某用户名在 10 分钟内失败总次数（不区分 IP），防止换 IP 绕过
create or replace function admin_login_user_count(p_username text)
returns int
language sql
stable
as $$
  select coalesce(sum(case when first_try >= now() - interval '10 minutes' then count else 0 end), 0)
  from admin_login_attempts
  where key like p_username || '|%';
$$;
