-- Break Room multiplayer: private two-player rooms joined by a code or link.
--
-- A room holds one game between two signed-in students: the host who made it and the guest who
-- joined with its code. Only those two can see the room. Nobody writes rooms directly: every move
-- goes through play_room_move(), which checks it is that player's turn and that the move is legal,
-- then works out a win or draw. Rooms are short-lived game state, not study data: a room left
-- untouched for a day is removed.
--
-- New games are added by giving room_new_state() and room_apply_move() a branch for them (for
-- example chess or checkers later), plus the name in the game check below.

create table public.game_rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[A-HJ-NP-Z2-9]{6}$'),
  game text not null check (game in ('ttt', 'connect4')),
  host uuid not null references public.profiles (id) on delete cascade,
  guest uuid references public.profiles (id) on delete cascade check (guest is null or guest <> host),
  -- The board. Cells hold 0 (empty), 1 (host) or 2 (guest).
  state jsonb not null,
  -- Whose turn it is: 1 = host, 2 = guest. Who starts swaps every rematch.
  turn smallint not null default 1 check (turn in (1, 2)),
  starter smallint not null default 1 check (starter in (1, 2)),
  status text not null default 'waiting' check (status in ('waiting', 'playing', 'finished', 'left')),
  -- 0 = draw, 1 = host won, 2 = guest won.
  winner smallint check (winner in (0, 1, 2)),
  moves integer not null default 0,
  last_move integer,
  host_wins integer not null default 0,
  guest_wins integer not null default 0,
  draws integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index game_rooms_host_idx on public.game_rooms (host, updated_at desc);
create index game_rooms_guest_idx on public.game_rooms (guest, updated_at desc);

alter table public.game_rooms enable row level security;
create policy "Players see their rooms" on public.game_rooms for select to authenticated
  using ((select auth.uid()) in (host, guest));
revoke all on public.game_rooms from anon, authenticated;
grant select on public.game_rooms to authenticated;

-- Live updates for the two players (Supabase Realtime keeps to the read rule above).
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table public.game_rooms;
  end if;
end;
$$;

/** An empty board for a game. */
create function public.room_new_state(p_game text)
returns jsonb
language sql
immutable
set search_path = ''
as $$
  select case p_game
    when 'ttt' then jsonb_build_object('b', to_jsonb(array_fill(0, array[9])))
    when 'connect4' then jsonb_build_object('b', to_jsonb(array_fill(0, array[42])))
  end;
$$;

/** True when `p` has `n` in a line through the board (rows x cols) starting anywhere. */
create function public.room_has_line(b int[], p int, rows int, cols int, n int)
returns boolean
language plpgsql
immutable
set search_path = ''
as $$
declare
  r int; c int; k int; dr int; dc int;
  dirs int[] := array[0,1, 1,0, 1,1, 1,-1];
begin
  for r in 0 .. rows - 1 loop
    for c in 0 .. cols - 1 loop
      continue when b[r * cols + c + 1] <> p;
      for d in 0 .. 3 loop
        dr := dirs[d * 2 + 1];
        dc := dirs[d * 2 + 2];
        k := 1;
        while k < n
          and r + dr * k between 0 and rows - 1
          and c + dc * k between 0 and cols - 1
          and b[(r + dr * k) * cols + (c + dc * k) + 1] = p loop
          k := k + 1;
        end loop;
        if k = n then
          return true;
        end if;
      end loop;
    end loop;
  end loop;
  return false;
end;
$$;

/**
 * Apply a move for player p. Returns the new state, the cell that was filled and the result
 * (null = game goes on, 0 = draw, p = p won). Raises an error for an illegal move.
 */
create function public.room_apply_move(p_game text, p_state jsonb, p int, p_move int, out state jsonb, out cell int, out result smallint)
language plpgsql
immutable
set search_path = ''
as $$
declare
  b int[] := array(select jsonb_array_elements_text(p_state -> 'b')::int);
  r int;
begin
  if p_game = 'ttt' then
    if p_move is null or p_move not between 0 and 8 or b[p_move + 1] <> 0 then
      raise exception 'That square is taken' using errcode = '22023';
    end if;
    cell := p_move;
    b[cell + 1] := p;
    result := case when public.room_has_line(b, p, 3, 3, 3) then p when 0 <> all (b) then 0 end;
  elsif p_game = 'connect4' then
    if p_move is null or p_move not between 0 and 6 or b[p_move + 1] <> 0 then
      raise exception 'That column is full' using errcode = '22023';
    end if;
    -- The counter drops to the lowest empty row of the column.
    for r in reverse 5 .. 0 loop
      if b[r * 7 + p_move + 1] = 0 then
        cell := r * 7 + p_move;
        exit;
      end if;
    end loop;
    b[cell + 1] := p;
    result := case when public.room_has_line(b, p, 6, 7, 4) then p when 0 <> all (b) then 0 end;
  else
    raise exception 'Unknown game' using errcode = '22023';
  end if;
  state := jsonb_build_object('b', to_jsonb(b));
end;
$$;

/** A room as its players see it, with both names. Only for the room's own players. */
create function public.room_view(r public.game_rooms)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select to_jsonb(r) || jsonb_build_object(
    'host_name', coalesce(nullif((select display_name from public.profiles where id = r.host), ''), 'Player 1'),
    'guest_name', coalesce(nullif((select display_name from public.profiles where id = r.guest), ''), 'Player 2'),
    'me', case when r.host = (select auth.uid()) then 1 when r.guest = (select auth.uid()) then 2 end
  );
$$;

/** Make a new room. At most 5 unfinished rooms each; rooms untouched for a day are removed. */
create function public.create_game_room(p_game text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  room public.game_rooms;
  alphabet text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  new_code text;
  tries int := 0;
begin
  if uid is null then
    raise exception 'Sign in to play with a friend' using errcode = '42501';
  end if;
  if public.room_new_state(p_game) is null then
    raise exception 'Unknown game' using errcode = '22023';
  end if;
  delete from public.game_rooms where updated_at < now() - interval '1 day';
  if (select count(*) from public.game_rooms where host = uid and status in ('waiting', 'playing')) >= 5 then
    raise exception 'You already have 5 open rooms. Leave one first.' using errcode = '54000';
  end if;
  loop
    new_code := (select string_agg(substr(alphabet, 1 + floor(random() * 32)::int, 1), '') from generate_series(1, 6));
    exit when not exists (select 1 from public.game_rooms where code = new_code);
    tries := tries + 1;
    if tries > 20 then
      raise exception 'Could not make a room code. Please try again.';
    end if;
  end loop;
  insert into public.game_rooms (code, game, host, state)
  values (new_code, p_game, uid, public.room_new_state(p_game))
  returning * into room;
  return public.room_view(room);
end;
$$;

/** Join a friend's room with its code. Joining a room you are already in just opens it. */
create function public.join_game_room(p_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  room public.game_rooms;
begin
  if uid is null then
    raise exception 'Sign in to play with a friend' using errcode = '42501';
  end if;
  select * into room from public.game_rooms where code = upper(trim(p_code)) for update;
  if room.id is null then
    raise exception 'No room has that code. Check it and try again.' using errcode = 'P0002';
  end if;
  if uid in (room.host, room.guest) then
    return public.room_view(room);
  end if;
  if room.guest is not null or room.status <> 'waiting' then
    raise exception 'That room is already full.' using errcode = '55000';
  end if;
  update public.game_rooms set guest = uid, status = 'playing', updated_at = now()
  where id = room.id
  returning * into room;
  return public.room_view(room);
end;
$$;

/** Open a room you are in (also used after a live update). */
create function public.get_game_room(p_code text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  room public.game_rooms;
begin
  select * into room from public.game_rooms where code = upper(trim(p_code)) and (select auth.uid()) in (host, guest);
  if room.id is null then
    return null;
  end if;
  return public.room_view(room);
end;
$$;

/**
 * Play a move. p_moves is how many moves the player's screen has seen, so a move made on an
 * out-of-date board (for example a double tap) is refused instead of landing in the wrong place.
 */
create function public.play_room_move(p_room uuid, p_move int, p_moves int)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid := (select auth.uid());
  room public.game_rooms;
  me smallint;
  applied record;
begin
  select * into room from public.game_rooms where id = p_room for update;
  if room.id is null or uid is null or uid not in (room.host, coalesce(room.guest, room.host)) then
    raise exception 'Room not found' using errcode = 'P0002';
  end if;
  me := case when uid = room.host then 1 else 2 end;
  if room.status <> 'playing' then
    raise exception 'This game is not being played' using errcode = '55000';
  end if;
  if room.turn <> me then
    raise exception 'It is not your turn' using errcode = '55000';
  end if;
  if p_moves is distinct from room.moves then
    raise exception 'The board changed. Look again before moving.' using errcode = '40001';
  end if;
  select * into applied from public.room_apply_move(room.game, room.state, me, p_move);
  update public.game_rooms set
    state = applied.state,
    moves = room.moves + 1,
    last_move = applied.cell,
    turn = 3 - me,
    status = case when applied.result is null then 'playing' else 'finished' end,
    winner = applied.result,
    host_wins = room.host_wins + case when applied.result = 1 then 1 else 0 end,
    guest_wins = room.guest_wins + case when applied.result = 2 then 1 else 0 end,
    draws = room.draws + case when applied.result = 0 then 1 else 0 end,
    updated_at = now()
  where id = room.id
  returning * into room;
  return public.room_view(room);
end;
$$;

/** Start another game in the same room, with the other player going first. */
create function public.rematch_game_room(p_room uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  room public.game_rooms;
begin
  select * into room from public.game_rooms where id = p_room and (select auth.uid()) in (host, guest) for update;
  if room.id is null then
    raise exception 'Room not found' using errcode = 'P0002';
  end if;
  if room.status <> 'finished' then
    return public.room_view(room);
  end if;
  update public.game_rooms set
    state = public.room_new_state(room.game), moves = 0, last_move = null, winner = null,
    starter = 3 - room.starter, turn = 3 - room.starter, status = 'playing', updated_at = now()
  where id = room.id
  returning * into room;
  return public.room_view(room);
end;
$$;

/** Leave a room. A waiting room is closed; leaving a game in play ends it. */
create function public.leave_game_room(p_room uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  room public.game_rooms;
begin
  select * into room from public.game_rooms where id = p_room and (select auth.uid()) in (host, guest) for update;
  if room.id is null then
    return;
  end if;
  if room.guest is null then
    delete from public.game_rooms where id = room.id;
  else
    update public.game_rooms set status = 'left', updated_at = now() where id = room.id;
  end if;
end;
$$;

/** The student's rooms that are still open, newest first. */
create function public.my_game_rooms()
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(jsonb_agg(public.room_view(r) order by r.updated_at desc), '[]')
  from public.game_rooms r
  where (select auth.uid()) in (r.host, r.guest) and r.status in ('waiting', 'playing', 'finished')
    and r.updated_at > now() - interval '1 day';
$$;

revoke execute on function public.room_new_state(text), public.room_has_line(int[], int, int, int, int), public.room_apply_move(text, jsonb, int, int), public.room_view(public.game_rooms),
  public.create_game_room(text), public.join_game_room(text), public.get_game_room(text), public.play_room_move(uuid, int, int), public.rematch_game_room(uuid), public.leave_game_room(uuid), public.my_game_rooms() from public, anon;
grant execute on function public.create_game_room(text), public.join_game_room(text), public.get_game_room(text), public.play_room_move(uuid, int, int), public.rematch_game_room(uuid), public.leave_game_room(uuid), public.my_game_rooms() to authenticated;
