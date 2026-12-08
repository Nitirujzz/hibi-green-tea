-- 6 Dec 2026: hard mode (daily ranking + champion coupons + month points) accepts scores from LINE accounts only.
-- Easy / normal stay open to nickname+PIN members. Client mirrors this (HARD_LINE in xmas4/index.html).
CREATE OR REPLACE FUNCTION public.xb_submit(p_token uuid, p_song text, p_mode text, p_acc numeric, p_ms integer, p_combo integer, p_perfect integer DEFAULT 0, p_final_miss integer DEFAULT NULL::integer)
 RETURNS json
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions'
AS $function$
declare mid uuid; v_day date := xb_today(); lim int; nd int; mk text; ok boolean := false; first_ever boolean;
begin
  mid := xb_session(p_token); if mid is null then return json_build_object('error','session'); end if;
  if p_mode = 'hard' and not exists (select 1 from xb_members where id = mid and line_user_id is not null)
    then return json_build_object('error','โหมดยากชิงอันดับ ต้องเข้าด้วย LINE'); end if;
  if p_song is distinct from xb_song_of(v_day) then return json_build_object('error','เพลงของวันเปลี่ยนแล้ว รีเฟรชหน้าเว็บ'); end if;
  select notes into lim from xb_song_notes where song = p_song and mode = p_mode;
  if lim is null or p_acc is null or p_acc < 0 or p_acc > 100 or p_ms < 0 or p_ms > 140 or p_combo < 0 or p_combo > lim
     or coalesce(p_perfect,0) < 0 or coalesce(p_perfect,0) > lim or coalesce(p_final_miss,0) < 0
    then return json_build_object('error','คะแนนไม่ถูกต้อง'); end if;
  if exists (select 1 from xb_scores where member_id = mid and created_at > now() - interval '25 seconds')
    then return json_build_object('error','ส่งคะแนนถี่เกินไป รอสักครู่'); end if;
  if (select count(*) from xb_scores where member_id = mid and day = v_day) >= 40
    then return json_build_object('error','วันนี้ส่งคะแนนครบ 40 ครั้งแล้ว'); end if;
  mk := xb_mission_of(v_day)->>'kind';
  if p_mode in ('normal','hard') then
    ok := case mk when 'combo' then p_combo >= ceil(lim * 0.5)
                  when 'perfect' then coalesce(p_perfect,0) >= ceil(lim * 0.6)
                  when 'acc' then p_acc >= 92
                  when 'final' then p_final_miss = 0 and p_acc >= 70
                  when 'hard85' then p_mode = 'hard' and p_acc >= 85 else false end;
  end if;
  first_ever := not exists (select 1 from xb_scores where member_id = mid);
  insert into xb_scores(member_id, song, mode, accuracy, avg_ms, max_combo, day, perfects, final_miss, mission_ok)
    values (mid, p_song, p_mode, round(p_acc, 2), p_ms, p_combo, v_day, coalesce(p_perfect,0), p_final_miss, coalesce(ok,false));
  if first_ever then update xb_members set ref_ok = true where id = mid and ref_by is not null; end if;
  if v_day between '2026-12-01' and '2026-12-31' then
    insert into xb_coupons(member_id, kind, day, pct, code, valid_to) values (mid, 'daily', v_day, 5, xb_code('HBD'), v_day + 1) on conflict do nothing;
    select count(distinct day) into nd from xb_scores where member_id = mid and day between '2026-12-01' and '2026-12-31';
    if nd >= 3 then insert into xb_coupons(member_id, kind, day, perk, code) values (mid, 'stamp3', v_day, 'อัปเกรดนมโอ๊ตฟรี 1 แก้ว', xb_code('HB3')) on conflict do nothing; end if;
    if nd >= 5 then insert into xb_coupons(member_id, kind, day, pct, code) values (mid, 'stamp5', v_day, 10, xb_code('HB5')) on conflict do nothing; end if;
    if nd >= 7 then insert into xb_coupons(member_id, kind, day, pct, code) values (mid, 'stamp7', v_day, 20, xb_code('HB7')) on conflict do nothing; end if;
  end if;
  return xb_me(p_token);
end $function$;
