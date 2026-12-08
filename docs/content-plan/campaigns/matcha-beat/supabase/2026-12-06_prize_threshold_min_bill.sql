-- 6 Dec 2026 (owner-approved):
--  1) Monthly prizes only for eligible members: hard-mode ranked days >= 7 OR points >= 30.
--     Prize ranks 1-10 are assigned among eligible members only; the full leaderboard still shows everyone.
--  2) Coupons (HBD/HB3/HB5/HB7/HBW) need a bill of >= 150 THB to redeem.
--  3) Staff must enter the bill amount when redeeming -> stored for end-of-month ROI.

alter table xb_coupons add column if not exists bill_amount int;
alter table xb_wins    add column if not exists bill_amount int;

create or replace function xb_min_bill() returns int language sql immutable as $$ select 150 $$;
create or replace function xb_eligible(p_points int, p_days int) returns boolean language sql immutable
as $$ select coalesce(p_points, 0) >= 30 or coalesce(p_days, 0) >= 7 $$;

create or replace function xb_month_ranked()
returns table(member_id uuid, points int, firsts int, seconds int, days int, joined timestamptz,
              rank_pts int, mission_pts int, ref_pts int, eligible boolean, rk int, prize_rk int)
language sql stable security definer set search_path = public as $$
  select z.member_id, z.points, z.firsts, z.seconds, z.days, z.joined, z.rank_pts, z.mission_pts, z.ref_pts, z.el,
         (row_number() over (order by z.points desc, z.firsts desc, z.seconds desc, z.days desc, z.joined))::int,
         (case when z.el then row_number() over (partition by z.el order by z.points desc, z.firsts desc, z.seconds desc, z.days desc, z.joined) end)::int
  from (select p.*, xb_eligible(p.points, p.days) el from xb_points_table() p where p.points > 0) z
$$;
revoke execute on function xb_month_ranked() from public, anon, authenticated;

-- public monthly board: add days + eligible
create or replace function xb_month() returns json language sql stable security definer set search_path = public as $$
  select json_build_object('final', xb_today() > '2026-12-31', 'rule', json_build_object('days', 7, 'points', 30),
    'rows', coalesce(json_agg(json_build_object('nickname', m.nickname, 'points', r.points, 'firsts', r.firsts, 'days', r.days,
                                                'eligible', r.eligible, 'prize_rank', r.prize_rk) order by r.rk), '[]'::json))
  from (select * from xb_month_ranked() where rk <= 20) r join xb_members m on m.id = r.member_id
$$;

-- member box: add days / eligible / prize_rank
create or replace function xb_me(p_token uuid) returns json language plpgsql security definer set search_path = public as $$
declare mid uuid; m xb_members; pts json;
begin
  mid := xb_session(p_token); if mid is null then return json_build_object('error','session'); end if;
  perform xb_settle();
  select * into m from xb_members where id = mid;
  select json_build_object('points', points, 'rank', rk, 'rank_pts', rank_pts, 'mission_pts', mission_pts, 'ref_pts', ref_pts,
                           'days', days, 'eligible', eligible, 'prize_rank', prize_rk) into pts
    from xb_month_ranked() where member_id = mid;
  return json_build_object(
    'nickname', m.nickname, 'ref_code', m.ref_code, 'line', m.line_user_id is not null, 'push_ok', m.push_ok,
    'friends', (select count(*) from xb_members where ref_by = mid and ref_ok),
    'mission_today', exists (select 1 from xb_scores where member_id = mid and day = xb_today() and mission_ok),
    'days', coalesce((select json_agg(day order by day) from (select distinct day from xb_scores where member_id = mid and day between '2026-12-01' and '2026-12-31') z), '[]'::json),
    'today_best', (select json_build_object('mode', mode, 'accuracy', accuracy, 'avg_ms', avg_ms) from xb_scores
                   where member_id = mid and day = xb_today() and mode = 'hard' order by accuracy desc, avg_ms limit 1),
    'month', pts, 'min_bill', xb_min_bill(),
    'coupons', coalesce((select json_agg(c order by c.sort, c.day desc) from (
        select kind, day, pct, perk, code, valid_to, redeemed_at is not null as redeemed,
               (valid_to is not null and valid_to < xb_today()) as expired, 1 as sort
          from xb_coupons where member_id = mid
        union all
        select 'win', day, pct, null, code, null, redeemed_at is not null, false, 0 from xb_wins where member_id = mid) c), '[]'::json));
end $$;

-- staff lookup: add bill_amount + min_bill
create or replace function xb_admin_lookup(p_token uuid, p_code text) returns json language plpgsql security definer set search_path = public as $$
declare who text := xb_admin_name(p_token); c text := upper(btrim(p_code)); r record; st text;
begin
  if who is null then return json_build_object('error','session'); end if;
  select x.* into r from (
    select code, member_id, kind, day, pct, perk, valid_to, redeemed_at, redeemed_by, bill_amount from xb_coupons
    union all select code, member_id, 'win', day, pct, null, null, redeemed_at, redeemed_by, bill_amount from xb_wins) x where x.code = c;
  if r.code is null then return json_build_object('status','notfound','code',c); end if;
  st := case when r.redeemed_at is not null then 'used' when r.valid_to is not null and r.valid_to < xb_today() then 'expired' else 'ok' end;
  return json_build_object('status', st, 'code', r.code, 'label', xb_kind_label(r.kind, r.pct, r.perk), 'kind', r.kind, 'day', r.day,
    'valid_to', r.valid_to, 'redeemed_at', r.redeemed_at, 'redeemed_by', r.redeemed_by, 'bill_amount', r.bill_amount, 'min_bill', xb_min_bill(),
    'member', (select json_build_object('nickname', nickname, 'line', line_user_id is not null, 'joined', created_at,
                 'days', (select count(distinct day) from xb_scores where member_id = r.member_id)) from xb_members where id = r.member_id));
end $$;

-- staff redeem: bill amount required, >= 150
drop function if exists xb_admin_redeem(uuid, text, text);
create or replace function xb_admin_redeem(p_token uuid, p_code text, p_note text default null, p_bill int default null)
returns json language plpgsql security definer set search_path = public as $$
declare who text := xb_admin_name(p_token); c text := upper(btrim(p_code)); res json; n int;
begin
  if who is null then return json_build_object('error','session'); end if;
  if p_bill is null or p_bill <= 0 then return json_build_object('error','กรอกยอดบิล (บาท) ก่อนกดใช้คูปอง'); end if;
  if p_bill < xb_min_bill() then return json_build_object('error','ยอดบิลยังไม่ครบ ' || xb_min_bill() || ' บาท ใช้คูปองไม่ได้'); end if;
  if p_bill > 100000 then return json_build_object('error','ยอดบิลไม่ถูกต้อง'); end if;
  res := xb_admin_lookup(p_token, c);
  if res->>'status' <> 'ok' then return res; end if;
  update xb_coupons set redeemed_at = now(), redeemed_by = who, bill_amount = p_bill where code = c and redeemed_at is null; get diagnostics n = row_count;
  if n = 0 then update xb_wins set redeemed_at = now(), redeemed_by = who, bill_amount = p_bill where code = c and redeemed_at is null; end if;
  insert into xb_admin_log(admin, action, ref, note) values (who, 'redeem', c, concat_ws(' · ', p_bill || ' บาท', p_note));
  return xb_admin_lookup(p_token, c);
end $$;
grant execute on function xb_admin_redeem(uuid, text, text, int) to anon, authenticated;

-- finalize: prize ranks among eligible only
create or replace function xb_admin_prize(p_token uuid, p_action text, p_rank integer default null, p_note text default null)
returns json language plpgsql security definer set search_path = public as $$
declare who text := xb_admin_name(p_token);
begin
  if who is null then return json_build_object('error','session'); end if;
  if p_action = 'finalize' then
    if xb_today() <= '2026-12-31' then return json_build_object('error','ปิดผลได้หลัง 31 ธ.ค. เท่านั้น'); end if;
    if exists (select 1 from xb_prizes) then return json_build_object('error','ปิดผลไปแล้ว'); end if;
    insert into xb_prizes(rank, member_id, prize, points)
      select prize_rk, member_id, xb_prize_for(prize_rk), points from xb_month_ranked() where prize_rk <= 10;
  elsif p_action = 'verify' then update xb_prizes set verified_at = now(), verified_by = who, verify_note = p_note where rank = p_rank;
  elsif p_action = 'reject' then update xb_prizes set verified_at = null, verified_by = who, verify_note = 'ไม่ผ่าน: ' || coalesce(p_note, '') where rank = p_rank;
  elsif p_action = 'deliver' then
    if not exists (select 1 from xb_prizes where rank = p_rank and verified_at is not null) then return json_build_object('error','ต้องยืนยันตัวตน/เล่นยืนยันก่อนมอบรางวัล'); end if;
    update xb_prizes set delivered_at = now(), delivered_by = who where rank = p_rank;
  else return json_build_object('error','action'); end if;
  insert into xb_admin_log(admin, action, ref, note) values (who, 'prize_' || p_action, p_rank::text, p_note);
  return xb_admin_overview(p_token);
end $$;

-- overview: eligibility in month table + bill stats
create or replace function xb_admin_overview(p_token uuid) returns json language plpgsql security definer set search_path = public as $$
declare who text := xb_admin_name(p_token); td date := xb_today();
begin
  if who is null then return json_build_object('error','session'); end if;
  perform xb_settle();
  return json_build_object('admin', who, 'today', td, 'song', xb_song_of(td), 'mission', xb_mission_of(td),
    'stats', json_build_object(
      'members', (select count(*) from xb_members), 'line_members', (select count(*) from xb_members where line_user_id is not null),
      'players_today', (select count(distinct member_id) from xb_scores where day = td), 'plays_today', (select count(*) from xb_scores where day = td),
      'missions_today', (select count(distinct member_id) from xb_scores where day = td and mission_ok),
      'coupons_issued', (select count(*) from xb_coupons) + (select count(*) from xb_wins),
      'coupons_used', (select count(*) from xb_coupons where redeemed_at is not null) + (select count(*) from xb_wins where redeemed_at is not null),
      'used_today', (select count(*) from xb_coupons where (redeemed_at at time zone 'Asia/Bangkok')::date = td) + (select count(*) from xb_wins where (redeemed_at at time zone 'Asia/Bangkok')::date = td)),
    'bills', (select json_build_object('count', count(b), 'total', coalesce(sum(b), 0), 'avg', coalesce(round(avg(b)), 0),
                'discount', coalesce(round(sum(b * pct / 100.0)), 0))
              from (select bill_amount b, coalesce(pct, 0) pct from xb_coupons where bill_amount is not null
                    union all select bill_amount, pct from xb_wins where bill_amount is not null) q),
    'by_day', coalesce((select json_agg(x order by x.day desc) from (select day, count(distinct member_id) players, count(*) plays from xb_scores group by day order by day desc limit 14) x), '[]'::json),
    'winners', coalesce((select json_agg(json_build_object('day', w.day, 'song', w.song, 'nickname', m.nickname, 'accuracy', w.accuracy, 'pct', w.pct, 'code', w.code,
                  'redeemed_at', w.redeemed_at, 'redeemed_by', w.redeemed_by, 'bill_amount', w.bill_amount) order by w.day desc) from xb_wins w join xb_members m on m.id = w.member_id), '[]'::json),
    'month', coalesce((select json_agg(json_build_object('rank', z.rk, 'nickname', m.nickname, 'points', z.points, 'firsts', z.firsts, 'days', z.days,
                  'eligible', z.eligible, 'prize_rank', z.prize_rk, 'rank_pts', z.rank_pts, 'mission_pts', z.mission_pts, 'ref_pts', z.ref_pts,
                  'prize', case when z.prize_rk <= 10 then xb_prize_for(z.prize_rk) end, 'member_id', z.member_id) order by z.rk)
                from xb_month_ranked() z join xb_members m on m.id = z.member_id where z.rk <= 20), '[]'::json),
    'rule', json_build_object('days', 7, 'points', 30, 'min_bill', xb_min_bill()),
    'final', td > '2026-12-31',
    'prizes', coalesce((select json_agg(json_build_object('rank', p.rank, 'nickname', m.nickname, 'prize', p.prize, 'points', p.points, 'verified_at', p.verified_at,
                  'verified_by', p.verified_by, 'verify_note', p.verify_note, 'delivered_at', p.delivered_at, 'delivered_by', p.delivered_by) order by p.rank)
                from xb_prizes p left join xb_members m on m.id = p.member_id), '[]'::json),
    'recent', coalesce((select json_agg(l order by l.created_at desc) from (select admin, action, ref, note, created_at from xb_admin_log where action <> 'login' order by created_at desc limit 25) l), '[]'::json),
    'push', coalesce((select json_agg(x order by x.created_at desc) from (select p.day, p.kind, p.status, m.nickname, p.created_at from xb_push_log p left join xb_members m on m.id = p.member_id order by p.created_at desc limit 25) x), '[]'::json),
    'config', (select coalesce(json_object_agg(key, value), '{}'::json) from xb_config));
end $$;
