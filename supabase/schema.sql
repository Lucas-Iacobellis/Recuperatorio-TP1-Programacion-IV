-- ============================================================
-- Cine Recuperatorio — esquema de Supabase (Postgres 15+)
-- Ejecutar en Supabase → SQL Editor → New query
-- Los nombres de columnas coinciden con src/app/core/models.ts
-- ============================================================

create extension if not exists pgcrypto;

-- ---------- Catálogo ----------
create table if not exists public.movies (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  synopsis text default '',
  image_url text default '',
  duration_min integer not null default 100,
  age_rating integer,                       -- 13, 18 o null
  genres text[] default '{}',
  price numeric(10,2) not null default 5000,
  preventa_price numeric(10,2) default 3500,
  preventa_enabled boolean default true,
  release_date timestamptz,
  is_upcoming boolean default false,
  total_sales integer default 0,
  created_at timestamptz default now()
);

create table if not exists public.functions (
  id uuid primary key default gen_random_uuid(),
  movie_id uuid not null references public.movies(id) on delete cascade,
  room text not null,
  start_time timestamptz not null,
  end_time timestamptz not null,
  format text not null check (format in ('2D','3D','4D','5D')),
  language text not null check (language in ('castellano','subtitulada')),
  price_base numeric(10,2) not null default 5000,
  status text not null default 'scheduled' check (status in ('scheduled','cancelled')),
  created_by uuid,
  created_at timestamptz default now()
);
create index if not exists functions_time_idx on public.functions (start_time);

create table if not exists public.seats (
  id uuid primary key default gen_random_uuid(),
  function_id uuid not null references public.functions(id) on delete cascade,
  row text not null,
  col integer not null,
  block integer not null check (block between 1 and 3),
  type text not null check (type in ('standard','vip','accessible')),
  status text not null default 'available' check (status in ('available','hold','occupied')),
  price_modifier numeric(4,2) default 1,
  hold_by uuid,
  hold_until timestamptz,
  unique (function_id, row, col)
);
create index if not exists seats_function_idx on public.seats (function_id);

-- ---------- Usuarios, roles y beneficios ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text default '',
  name text default '',
  surname text default '',
  birth_date date,
  role text not null default 'client',
  points integer not null default 0,
  credits numeric(10,2) not null default 0,
  created_at timestamptz default now()
);
alter table public.profiles
  drop column if exists blood_type,
  drop column if exists eye_color,
  drop column if exists vacation_days;

create table if not exists public.roles (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  permissions text[] default '{}',
  created_at timestamptz default now()
);

create table if not exists public.coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  percentage integer not null,
  target text not null default 'all' check (target in ('all','over50','first')),
  active boolean default true
);

create table if not exists public.rewards (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text default '',
  points_cost integer not null,
  type text not null default 'entry' check (type in ('entry','candy')),
  active boolean default true
);

create table if not exists public.redemptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  reward_id uuid references public.rewards(id) on delete set null,
  reward_name text default '',
  points_cost integer default 0,
  created_at timestamptz default now()
);

-- ---------- Candy ----------
create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  category text default 'Snacks',
  price numeric(10,2) not null,
  image_url text default '',
  active boolean default true
);

create table if not exists public.combos (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  description text default '',
  price numeric(10,2) not null,
  active boolean default true
);

-- ---------- Ventas ----------
create table if not exists public.purchases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references public.profiles(id) on delete set null,
  function_id uuid not null references public.functions(id),
  total numeric(10,2) not null,
  discount numeric(10,2) default 0,
  credit_used numeric(10,2) default 0,
  status text not null default 'completed' check (status in ('completed','cancelled','cancelled_by_cinema')),
  qr_code text not null unique,
  entry_validated boolean default false,
  candy_delivered boolean default false,
  items jsonb default '[]'::jsonb,
  created_at timestamptz default now()
);
create index if not exists purchases_user_idx on public.purchases (user_id);
create index if not exists purchases_created_idx on public.purchases (created_at);

-- ---------- Interacción ----------
create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  movie_id uuid not null references public.movies(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  user_name text default '',
  rating integer not null check (rating between 1 and 5),
  comment text default '',
  created_at timestamptz default now()
);

create table if not exists public.proposals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  user_email text default '',
  title text not null,
  description text default '',
  reason text default '',
  status text not null default 'pending' check (status in ('pending','accepted','rejected')),
  created_at timestamptz default now()
);

create table if not exists public.waitlists (
  id uuid primary key default gen_random_uuid(),
  function_id uuid not null references public.functions(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  user_name text default '',
  position integer not null default 1,
  status text not null default 'waiting' check (status in ('waiting','notified','expired','purchased')),
  expires_at timestamptz,
  created_at timestamptz default now()
);

create table if not exists public.alerts (
  id uuid primary key default gen_random_uuid(),
  movie_id uuid not null references public.movies(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz default now(),
  unique (movie_id, user_id)
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  title text not null,
  body text default '',
  read boolean default false,
  link text,
  created_at timestamptz default now()
);

create table if not exists public.logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid,
  user_name text default '',
  action text not null,
  entity_type text not null,
  entity_id uuid,
  details text,
  created_at timestamptz default now()
);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

create or replace function public.has_permission(p_permission text)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and (
        p.role = 'admin'
        or (p.role = 'employee' and p_permission = 'validation')
        or exists (
          select 1 from public.roles r
          where r.id::text = p.role and p_permission = any(r.permissions)
        )
      )
  );
$$;

revoke all on function public.is_admin() from public;
revoke all on function public.has_permission(text) from public;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.has_permission(text) to authenticated;

-- ============================================================
-- Perfil automático al registrarse
-- ============================================================
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, name, surname, birth_date, role)
  values (new.id, coalesce(new.email, ''), coalesce(new.raw_user_meta_data ->> 'name', ''),
          coalesce(new.raw_user_meta_data ->> 'surname', ''),
          nullif(new.raw_user_meta_data ->> 'birth_date', '')::date, 'client')
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

create or replace function public.guard_profile_privileges()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
as $$
begin
  if coalesce(auth.role(), '') in ('service_role', 'postgres', 'supabase_admin')
     or public.is_admin() then
    return new;
  end if;

  if new.role is distinct from old.role
     or new.points is distinct from old.points
     or new.credits is distinct from old.credits
     or new.created_at is distinct from old.created_at then
    raise exception 'No tenés permiso para modificar permisos o saldos'
      using errcode = '42501';
  end if;

  return new;
end;
$$;

drop trigger if exists profiles_guard_privileges on public.profiles;
create trigger profiles_guard_privileges
before update on public.profiles
for each row execute function public.guard_profile_privileges();

-- ============================================================
-- Cancelación atómica de una función por parte del cine
-- (crédito total + butacas liberadas + notificación, todo o nada)
-- ============================================================
create or replace function public.cancel_function_atomic(p_function_id uuid, p_user_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  rec record;
  v_title text;
begin
  if auth.uid() is null or not public.has_permission('functions') then
    raise exception 'No tenés permiso para cancelar funciones'
      using errcode = '42501';
  end if;

  select m.title into v_title from public.functions f
    join public.movies m on m.id = f.movie_id where f.id = p_function_id;
  if v_title is null then raise exception 'Función inexistente'; end if;

  update public.functions set status = 'cancelled' where id = p_function_id;

  for rec in select * from public.purchases
             where function_id = p_function_id and status = 'completed' loop
    update public.purchases set status = 'cancelled_by_cinema' where id = rec.id;
    if rec.user_id is not null then
      update public.profiles set credits = credits + rec.total where id = rec.user_id;
      insert into public.notifications (user_id, title, body, link)
      values (rec.user_id, 'Función cancelada',
              format('Se canceló "%s". Acreditamos $%s en tu cuenta. Podés reubicarte en otra función.', v_title, rec.total),
              '/showtimes');
    end if;
  end loop;

  update public.seats set status = 'available', hold_by = null, hold_until = null
  where function_id = p_function_id;

  insert into public.logs (user_id, user_name, action, entity_type, entity_id, details)
  values (auth.uid(), coalesce((select name from public.profiles where id = auth.uid()), 'Sistema'),
          'cancel', 'function', p_function_id, 'Cancelación atómica con crédito y notificaciones');
end $$;

revoke all on function public.cancel_function_atomic(uuid, uuid) from public;
grant execute on function public.cancel_function_atomic(uuid, uuid) to authenticated;

-- ============================================================
-- Row Level Security
-- Acceso público de solo lectura al catálogo; escritura administrativa y
-- datos privados limitados por usuario/permiso.
-- ============================================================
do $$
declare
  p record;
begin
  for p in
    select policyname, tablename
    from pg_policies
    where schemaname = 'public'
      and tablename = any (array[
        'movies', 'functions', 'seats', 'profiles', 'roles', 'coupons', 'rewards',
        'redemptions', 'products', 'combos', 'purchases', 'reviews', 'proposals',
        'waitlists', 'alerts', 'notifications', 'logs'
      ])
  loop
    execute format('drop policy %I on public.%I', p.policyname, p.tablename);
  end loop;
end $$;

alter table public.movies        enable row level security;
alter table public.functions     enable row level security;
alter table public.seats         enable row level security;
alter table public.profiles      enable row level security;
alter table public.roles         enable row level security;
alter table public.coupons       enable row level security;
alter table public.rewards       enable row level security;
alter table public.redemptions   enable row level security;
alter table public.products      enable row level security;
alter table public.combos        enable row level security;
alter table public.purchases     enable row level security;
alter table public.reviews       enable row level security;
alter table public.proposals     enable row level security;
alter table public.waitlists     enable row level security;
alter table public.alerts        enable row level security;
alter table public.notifications enable row level security;
alter table public.logs          enable row level security;

grant usage on schema public to anon, authenticated;
revoke all on table
  public.movies, public.functions, public.seats, public.profiles, public.roles,
  public.coupons, public.rewards, public.redemptions, public.products, public.combos,
  public.purchases, public.reviews, public.proposals, public.waitlists, public.alerts,
  public.notifications, public.logs
from anon, authenticated;

grant select on public.movies, public.functions, public.seats, public.products,
  public.combos, public.coupons, public.rewards to anon, authenticated;
grant insert, update, delete on public.movies, public.functions, public.products,
  public.combos, public.coupons, public.rewards to authenticated;
grant insert, delete on public.seats to authenticated;
grant update (status, hold_by, hold_until) on public.seats to authenticated;

grant select on public.profiles, public.roles, public.redemptions, public.purchases,
  public.reviews, public.proposals, public.waitlists, public.alerts, public.notifications,
  public.logs to authenticated;
grant update (name, surname, birth_date, role)
  on public.profiles to authenticated;
grant insert on public.purchases, public.reviews, public.proposals, public.waitlists,
  public.alerts to authenticated;
grant update (entry_validated, candy_delivered) on public.purchases to authenticated;
grant insert, update, delete on public.roles to authenticated;
grant update, delete on public.proposals to authenticated;
grant delete on public.waitlists, public.alerts to authenticated;
grant update (read) on public.notifications to authenticated;

-- Catálogo público; únicamente el administrador puede modificarlo.
create policy movies_public_read on public.movies for select using (true);
create policy movies_admin_write on public.movies for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy functions_public_read on public.functions for select using (true);
create policy functions_admin_write on public.functions for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy seats_public_read on public.seats for select using (true);
create policy seats_admin_write on public.seats for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy seats_manage_own_hold on public.seats for update to authenticated
  using (
    status = 'available'
    or (status = 'hold' and (hold_by = auth.uid() or hold_until <= now()))
  )
  with check (
    (status = 'hold' and hold_by = auth.uid() and hold_until > now())
    or (status = 'available' and hold_by is null and hold_until is null)
  );
create policy products_public_read on public.products for select using (true);
create policy products_admin_write on public.products for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy combos_public_read on public.combos for select using (true);
create policy combos_admin_write on public.combos for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy coupons_public_read on public.coupons for select using (true);
create policy coupons_admin_write on public.coupons for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy rewards_public_read on public.rewards for select using (true);
create policy rewards_admin_write on public.rewards for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy roles_authenticated_read on public.roles for select to authenticated
  using (true);
create policy roles_admin_write on public.roles for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- El usuario ve su perfil; solo el administrador puede asignar roles.
create policy profiles_read_own_or_admin on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_admin());
create policy profiles_update_own on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
create policy profiles_admin_write on public.profiles for all to authenticated
  using (public.is_admin()) with check (public.is_admin());

-- Cada usuario solo consulta y crea sus compras; solo personal autorizado valida QR.
create policy purchases_read_own_or_staff on public.purchases for select to authenticated
  using (
    user_id = auth.uid()
    or public.has_permission('validation')
    or public.is_admin()
  );
create policy purchases_insert_own on public.purchases for insert to authenticated
  with check (
    user_id = auth.uid()
    and status = 'completed'
    and entry_validated = false
    and candy_delivered = false
  );
create policy purchases_staff_validate on public.purchases for update to authenticated
  using (public.has_permission('validation') or public.is_admin())
  with check (public.has_permission('validation') or public.is_admin());

-- Reseñas públicas; el autor crea la suya y el administrador puede moderar.
create policy reviews_public_read on public.reviews for select using (true);
create policy reviews_insert_own on public.reviews for insert to authenticated
  with check (user_id = auth.uid());

-- Propuestas y listas de espera aisladas por usuario.
create policy proposals_read_own_or_admin on public.proposals for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
create policy proposals_insert_own on public.proposals for insert to authenticated
  with check (user_id = auth.uid() and status = 'pending');
create policy proposals_admin_update on public.proposals for update to authenticated
  using (public.is_admin()) with check (public.is_admin());
create policy proposals_admin_delete on public.proposals for delete to authenticated
  using (public.is_admin());
create policy waitlists_read_own_or_admin on public.waitlists for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
create policy waitlists_insert_own on public.waitlists for insert to authenticated
  with check (user_id = auth.uid() and status = 'waiting');
create policy waitlists_delete_own on public.waitlists for delete to authenticated
  using (user_id = auth.uid() or public.is_admin());
create policy alerts_manage_own on public.alerts for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Notificaciones y canjes: solo sus propietarios pueden leerlos.
create policy notifications_read_own on public.notifications for select to authenticated
  using (user_id = auth.uid());
create policy notifications_mark_own_read on public.notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy redemptions_read_own_or_admin on public.redemptions for select to authenticated
  using (user_id = auth.uid() or public.is_admin());
create policy logs_admin_read on public.logs for select to authenticated
  using (public.is_admin());

-- Realtime para ocupación / compras / notificaciones.
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'seats'
  ) then
    alter publication supabase_realtime add table public.seats;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'purchases'
  ) then
    alter publication supabase_realtime add table public.purchases;
  end if;
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'notifications'
  ) then
    alter publication supabase_realtime add table public.notifications;
  end if;
end $$;

-- Storage público de carteles; la escritura se limita al administrador.
insert into storage.buckets (id, name, public)
values ('posters', 'posters', true)
on conflict (id) do update set public = true;

drop policy if exists posters_public_read on storage.objects;
drop policy if exists posters_admin_insert on storage.objects;
drop policy if exists posters_admin_update on storage.objects;
drop policy if exists posters_admin_delete on storage.objects;
create policy posters_public_read on storage.objects for select
  using (bucket_id = 'posters');
create policy posters_admin_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'posters' and public.is_admin());
create policy posters_admin_update on storage.objects for update to authenticated
  using (bucket_id = 'posters' and public.is_admin())
  with check (bucket_id = 'posters' and public.is_admin());
create policy posters_admin_delete on storage.objects for delete to authenticated
  using (bucket_id = 'posters' and public.is_admin());

-- Catálogo de demostración para instalaciones nuevas. No modifica datos existentes.
do $seed$
begin
  if exists (select 1 from public.movies)
     or exists (select 1 from public.functions)
     or exists (select 1 from public.products)
     or exists (select 1 from public.combos) then
    raise notice 'Se omitió el seed: ya hay datos de catálogo.';
  else
    insert into public.movies (
      id, title, synopsis, image_url, duration_min, age_rating, genres,
      price, preventa_price, preventa_enabled, release_date, is_upcoming, total_sales
    ) values
      (
        md5('cine-demo:movie:hunger-games')::uuid,
        'Los Juegos del Hambre: Amanecer en la cosecha',
        'Katniss Everdeen regresa a la arena en una nueva entrega de la saga.',
        '/images/01.png', 158, 13, array['Aventura', 'Ciencia ficción'],
        7200, 5040, true, now() - interval '10 days', false, 0
      ),
      (
        md5('cine-demo:movie:hexe')::uuid,
        'Hechizo: Bienvenidos a Hexe',
        'Una joven bruja descubre su poder en una academia mágica.',
        '/images/02.png', 102, null, array['Animación', 'Fantasía', 'Familiar'],
        5800, 4060, true, now() - interval '5 days', false, 0
      ),
      (
        md5('cine-demo:movie:focker')::uuid,
        'La Nueva Focker',
        'Una divertida comedia familiar sobre las desventuras de los Focker.',
        '/images/03.png', 98, null, array['Comedia'],
        5400, 3780, true, now(), false, 0
      ),
      (
        md5('cine-demo:movie:rocky')::uuid,
        'Yo Soy Rocky',
        'La historia de un boxeador que lucha por su sueño.',
        '/images/04.png', 124, 13, array['Drama', 'Deporte'],
        6000, 4200, true, now(), false, 0
      )
    on conflict (id) do nothing;

    with film_order as (
      select
        m.id as movie_id,
        m.title,
        m.duration_min,
        m.price,
        row_number() over (
          order by case m.title
            when 'Los Juegos del Hambre: Amanecer en la cosecha' then 1
            when 'Hechizo: Bienvenidos a Hexe' then 2
            when 'La Nueva Focker' then 3
            else 4
          end
        ) - 1 as film_index
      from public.movies m
      where m.id in (
        md5('cine-demo:movie:hunger-games')::uuid,
        md5('cine-demo:movie:hexe')::uuid,
        md5('cine-demo:movie:focker')::uuid,
        md5('cine-demo:movie:rocky')::uuid
      )
    ),
    schedules(day_offset, slot, hour, minute, format, language) as (
      values
        (0, 0, 15, 0, '2D', 'castellano'),
        (0, 1, 18, 0, '2D', 'castellano'),
        (0, 2, 21, 0, '3D', 'castellano'),
        (1, 0, 16, 0, '2D', 'subtitulada'),
        (1, 1, 19, 0, '2D', 'castellano'),
        (1, 2, 22, 0, '3D', 'castellano'),
        (2, 0, 14, 0, '2D', 'castellano'),
        (2, 1, 17, 0, '3D', 'subtitulada'),
        (2, 2, 20, 0, '2D', 'castellano'),
        (3, 0, 15, 0, '2D', 'castellano'),
        (3, 1, 18, 0, '4D', 'castellano'),
        (3, 2, 21, 0, '2D', 'subtitulada')
    ),
    local_starts as (
      select
        f.*,
        s.day_offset,
        s.slot,
        s.format as schedule_format,
        s.language as schedule_language,
        (timezone('America/Argentina/Buenos_Aires', now())::date
          + s.day_offset + make_time(s.hour, s.minute, 0)) as start_local
      from film_order f
      cross join schedules s
    )
    insert into public.functions (
      id, movie_id, room, start_time, end_time, format, language, price_base, status
    )
    select
      md5('cine-demo:function:' || local_starts.movie_id::text || ':' || day_offset::text || ':' || slot::text)::uuid,
      local_starts.movie_id,
      'Sala ' || (1 + ((film_index + slot) % 5))::text,
      start_local at time zone 'America/Argentina/Buenos_Aires',
      (start_local + duration_min * interval '1 minute') at time zone 'America/Argentina/Buenos_Aires',
      case title
        when 'Los Juegos del Hambre: Amanecer en la cosecha' then '4D'
        when 'Hechizo: Bienvenidos a Hexe' then '3D'
        when 'La Nueva Focker' then '2D'
        else schedule_format
      end,
      case title
        when 'Los Juegos del Hambre: Amanecer en la cosecha' then 'castellano'
        when 'Hechizo: Bienvenidos a Hexe' then 'castellano'
        when 'La Nueva Focker' then 'castellano'
        when 'Yo Soy Rocky' then 'subtitulada'
        else schedule_language
      end,
      price,
      'scheduled'
    from local_starts
    on conflict (id) do nothing;

    with row_layout as (
      select
        chr(65 + row_number) as seat_row,
        case when chr(65 + row_number) in ('J', 'K') then 2 else 4 end as width_1,
        case when chr(65 + row_number) in ('J', 'K') then 10 else 20 end as width_2,
        case when chr(65 + row_number) in ('J', 'K') then 2 else 4 end as width_3
      from generate_series(0, 19) as rows(row_number)
    ),
    seat_positions as (
      select
        f.id as function_id,
        r.seat_row,
        b.block_number,
        b.column_offset + seat_numbers.seat_number as seat_column,
        case
          when r.seat_row in ('J', 'K') then 'accessible'
          when r.seat_row in ('R', 'S', 'T') then 'vip'
          else 'standard'
        end as seat_type,
        case when r.seat_row in ('R', 'S', 'T') then 1.5 else 1 end as price_modifier
      from public.functions f
      cross join row_layout r
      cross join lateral (
        values
          (1, r.width_1, 0),
          (2, r.width_2, r.width_1),
          (3, r.width_3, r.width_1 + r.width_2)
      ) as b(block_number, block_width, column_offset)
      cross join lateral generate_series(1, b.block_width) as seat_numbers(seat_number)
      where f.movie_id in (
        md5('cine-demo:movie:hunger-games')::uuid,
        md5('cine-demo:movie:hexe')::uuid,
        md5('cine-demo:movie:focker')::uuid,
        md5('cine-demo:movie:rocky')::uuid
      )
    )
    insert into public.seats (
      id, function_id, row, col, block, type, status, price_modifier
    )
    select
      md5('cine-demo:seat:' || function_id::text || ':' || seat_row || ':' || seat_column::text)::uuid,
      function_id,
      seat_row,
      seat_column,
      block_number,
      seat_type,
      'available',
      price_modifier
    from seat_positions
    on conflict (function_id, row, col) do nothing;

    insert into public.products (id, name, category, price, image_url, active)
    values
      (md5('cine-demo:product:popcorn-large')::uuid, 'Pochoclo grande', 'Snacks', 2800, '/images/05.jpg', true),
      (md5('cine-demo:product:popcorn-medium')::uuid, 'Pochoclo mediano', 'Snacks', 1900, '/images/06.jpg', true),
      (md5('cine-demo:product:soda')::uuid, 'Gaseosa 500 ml', 'Bebidas', 1400, '/images/07.jpg', true),
      (md5('cine-demo:product:nachos')::uuid, 'Nachos con queso', 'Snacks', 2400, '/images/08.jpg', true)
    on conflict (id) do nothing;

    insert into public.combos (id, name, description, price, active)
    values (
      md5('cine-demo:combo:movie')::uuid,
      'Combo Cine',
      'Entrada + pochoclo grande + gaseosa',
      7900,
      true
    )
    on conflict (id) do nothing;

    insert into public.coupons (id, code, percentage, target, active)
    values
      (md5('cine-demo:coupon:first-purchase')::uuid, 'PRIMERA20', 20, 'first', true),
      (md5('cine-demo:coupon:over-50')::uuid, 'MAYORES50', 15, 'over50', true)
    on conflict (code) do nothing;

    insert into public.rewards (id, name, description, points_cost, type, active)
    values
      (md5('cine-demo:reward:free-ticket')::uuid, 'Entrada gratis', 'Una entrada 2D para cualquier función', 500, 'entry', true),
      (md5('cine-demo:reward:popcorn')::uuid, 'Pochoclo grande', 'Un pochoclo grande en el candy', 150, 'candy', true)
    on conflict (id) do nothing;
  end if;
end
$seed$;
