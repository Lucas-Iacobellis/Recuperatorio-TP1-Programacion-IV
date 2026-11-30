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
  blood_type text,
  eye_color text,
  vacation_days integer,
  role text not null default 'client',
  points integer not null default 0,
  credits numeric(10,2) not null default 0,
  created_at timestamptz default now()
);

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

-- ============================================================
-- Perfil automático al registrarse
-- ============================================================
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, name, surname, role)
  values (new.id, coalesce(new.email, ''), coalesce(new.raw_user_meta_data ->> 'name', ''),
          coalesce(new.raw_user_meta_data ->> 'surname', ''), 'client')
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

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
  values (p_user_id, coalesce((select name from public.profiles where id = p_user_id), 'Sistema'),
          'cancel', 'function', p_function_id, 'Cancelación atómica con crédito y notificaciones');
end $$;

grant execute on function public.cancel_function_atomic(uuid, uuid) to authenticated;

-- ============================================================
-- Row Level Security
-- (lectura pública del catálogo; usuarios autenticados gestionan el resto)
-- ============================================================
alter table public.movies       enable row level security;
alter table public.functions    enable row level security;
alter table public.seats        enable row level security;
alter table public.profiles     enable row level security;
alter table public.roles        enable row level security;
alter table public.coupons      enable row level security;
alter table public.rewards      enable row level security;
alter table public.redemptions  enable row level security;
alter table public.products     enable row level security;
alter table public.combos       enable row level security;
alter table public.purchases    enable row level security;
alter table public.reviews      enable row level security;
alter table public.proposals    enable row level security;
alter table public.waitlists    enable row level security;
alter table public.alerts       enable row level security;
alter table public.notifications enable row level security;
alter table public.logs         enable row level security;

-- Catálogo público (lectura)
create policy "catalogo_publico" on public.movies for select using (true);
create policy "funciones_publicas" on public.functions for select using (true);
create policy "butacas_publicas" on public.seats for select using (true);
create policy "productos_publicos" on public.products for select using (true);
create policy "combos_publicos" on public.combos for select using (true);
create policy "cupones_publicos" on public.coupons for select using (true);
create policy "recompensas_publicas" on public.rewards for select using (true);

-- Escritura del catálogo: usuarios autenticados (en el TP se refina con roles)
create policy "admin_movies" on public.movies for all to authenticated using (true) with check (true);
create policy "admin_functions" on public.functions for all to authenticated using (true) with check (true);
create policy "admin_seats" on public.seats for all to authenticated using (true) with check (true);
create policy "admin_products" on public.products for all to authenticated using (true) with check (true);
create policy "admin_combos" on public.combos for all to authenticated using (true) with check (true);
create policy "admin_coupons" on public.coupons for all to authenticated using (true) with check (true);
create policy "admin_rewards" on public.rewards for all to authenticated using (true) with check (true);
create policy "admin_roles" on public.roles for all to authenticated using (true) with check (true);
create policy "admin_logs" on public.logs for all to authenticated using (true) with check (true);

-- Perfiles: lectura para autenticados, escritura solo del propio perfil
create policy "perfiles_lectura" on public.profiles for select to authenticated using (true);
create policy "perfiles_escritura" on public.profiles for update to authenticated
  using (auth.uid() = id) with check (auth.uid() = id);

-- Datos del usuario
create policy "compras_propias" on public.purchases for all to authenticated
  using (user_id = auth.uid() or user_id is null) with check (user_id = auth.uid() or user_id is null);
create policy "reseñas_propias" on public.reviews for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "propuestas_propias" on public.proposals for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "espera_propia" on public.waitlists for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "alertas_propias" on public.alerts for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "notificaciones_propias" on public.notifications for select to authenticated
  using (user_id = auth.uid());
create policy "notificaciones_lectura_escritura" on public.notifications for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "canjes_propios" on public.redemptions for select to authenticated
  using (user_id = auth.uid());

-- Realtime para ocupación / compras / notificaciones
alter publication supabase_realtime add table public.seats;
alter publication supabase_realtime add table public.purchases;
alter publication supabase_realtime add table public.notifications;

-- Storage: crear bucket "posters" (público) desde Supabase → Storage → New bucket
-- insert into storage.buckets (id, name, public) values ('posters','posters',true)
--   on conflict (id) do nothing;
