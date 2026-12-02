-- =====================================================================
-- Escuela de Música Roberto Carballo · Base de datos de la app de gestión
-- Pega TODO este archivo en Supabase → SQL Editor → Run.
-- Antes, crea tu usuario en Authentication → Users → Add user.
-- Se puede ejecutar más de una vez sin romper nada.
-- =====================================================================

create extension if not exists pgcrypto with schema extensions;

-- ---------- Administradores ----------
create table if not exists public.admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid())
$$;

-- ---------- Ajustes de la escuela (una sola fila) ----------
create table if not exists public.ajustes (
  id int primary key default 1 check (id = 1),
  escuela text default 'Escuela de Música Roberto Carballo',
  nif text default '',
  direccion text default 'Calle de los Olivos 9, 03501 Benidorm',
  telefono text default '+34 666 28 11 28',
  correo text default '',
  iban text default '',
  iva numeric default 0,
  serie text default '',
  siguiente_factura int default 1,
  porcentaje_profesor numeric default 50,
  cuota_individual numeric default 100,
  cuota_grupal numeric default 50,
  fin_curso date default make_date(extract(year from now())::int + case when extract(month from now()) >= 9 then 1 else 0 end, 6, 30)
);
insert into public.ajustes (id) values (1) on conflict do nothing;

-- ---------- Instrumentos ----------
create table if not exists public.instrumentos (
  id bigint generated always as identity primary key,
  nombre text unique not null,
  orden int default 0
);
insert into public.instrumentos (nombre, orden) values
  ('Canto',1),('Guitarra',2),('Piano',3),('Batería',4),('Violín',5),('Viola',6),
  ('Jardín musical',7),('Ukelele',8),('Bajo',9),('Acordeón',10),
  ('Percusión menor (cajón, bongós, maracas, güiro)',11)
on conflict (nombre) do nothing;

-- ---------- Profesores ----------
create table if not exists public.profesores (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  telefono text default '',
  porcentaje numeric,                       -- vacío = el de ajustes
  codigo text unique not null default upper(encode(extensions.gen_random_bytes(5), 'hex')),
  activo boolean default true,
  creado timestamptz default now()
);

-- ---------- Alumnos ----------
create table if not exists public.alumnos (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  tutor text default '',                    -- padre, madre o tutor
  telefono text default '',
  profesor_id uuid references public.profesores(id) on delete set null,
  instrumento text default '',
  modalidad text not null default 'individual' check (modalidad in ('individual','grupal')),
  cuota numeric,                            -- vacío = la de ajustes según modalidad
  notas text default '',
  consentimiento timestamptz,
  activo boolean default true,
  creado timestamptz default now()
);

-- ---------- Clases que se repiten cada semana ----------
create table if not exists public.series (
  id uuid primary key default gen_random_uuid(),
  profesor_id uuid references public.profesores(id) on delete set null,
  instrumento text default '',
  modalidad text not null default 'individual' check (modalidad in ('individual','grupal')),
  dia_semana int not null check (dia_semana between 1 and 7),   -- 1 = lunes
  hora time not null,
  duracion int not null default 60,
  desde date not null,
  hasta date not null,
  creado timestamptz default now()
);

create table if not exists public.series_alumnos (
  serie_id uuid references public.series(id) on delete cascade,
  alumno_id uuid references public.alumnos(id) on delete cascade,
  primary key (serie_id, alumno_id)
);

-- ---------- Cada clase del calendario ----------
create table if not exists public.clases (
  id uuid primary key default gen_random_uuid(),
  serie_id uuid references public.series(id) on delete set null,
  profesor_id uuid references public.profesores(id) on delete set null,
  instrumento text default '',
  modalidad text not null default 'individual' check (modalidad in ('individual','grupal')),
  fecha date not null,
  hora time not null,
  duracion int not null default 60,
  tipo text not null default 'semanal' check (tipo in ('semanal','suelta','recuperacion')),
  estado text not null default 'programada' check (estado in ('programada','hecha','cancelada')),
  precio numeric,
  notas text default '',
  creado timestamptz default now()
);
create index if not exists clases_fecha_idx on public.clases (fecha);
create unique index if not exists clases_serie_fecha_idx on public.clases (serie_id, fecha) where serie_id is not null;

create table if not exists public.clase_alumnos (
  id uuid primary key default gen_random_uuid(),
  clase_id uuid not null references public.clases(id) on delete cascade,
  alumno_id uuid not null references public.alumnos(id) on delete cascade,
  asistencia text not null default 'pendiente' check (asistencia in ('pendiente','asistio','falta')),
  respuesta text check (respuesta in ('si','no')),
  respuesta_at timestamptz,
  token uuid unique not null default gen_random_uuid(),
  recuperada_en uuid references public.clases(id) on delete set null,
  unique (clase_id, alumno_id)
);

-- ---------- Pagos y facturas ----------
create table if not exists public.pagos (
  id uuid primary key default gen_random_uuid(),
  alumno_id uuid references public.alumnos(id) on delete set null,
  alumno_nombre text default '',
  profesor_id uuid references public.profesores(id) on delete set null,
  clase_id uuid references public.clases(id) on delete set null,
  tipo text not null default 'mensualidad' check (tipo in ('mensualidad','suelta','otro')),
  concepto text default '',
  mes text not null,                        -- 'AAAA-MM'
  importe numeric not null default 0,
  pagado boolean default false,
  fecha_pago date,
  metodo text default '',
  factura text,
  factura_fecha date,
  creado timestamptz default now()
);
create index if not exists pagos_mes_idx on public.pagos (mes);

-- ---------- Pagos a profesores ----------
create table if not exists public.liquidaciones (
  id uuid primary key default gen_random_uuid(),
  profesor_id uuid references public.profesores(id) on delete cascade,
  mes text not null,
  importe numeric not null default 0,
  fecha date default current_date,
  notas text default ''
);

-- =====================================================================
-- SEGURIDAD: nadie ve nada salvo el administrador.
-- =====================================================================
do $$
declare t text;
begin
  foreach t in array array['ajustes','instrumentos','profesores','alumnos','series','series_alumnos',
                           'clases','clase_alumnos','pagos','liquidaciones'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists solo_admin on public.%I', t);
    execute format('create policy solo_admin on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t);
    execute format('revoke all on public.%I from anon', t);
  end loop;
end $$;

grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to authenticated;

alter table public.admins enable row level security;
drop policy if exists ver_mi_fila on public.admins;
create policy ver_mi_fila on public.admins for select to authenticated using (user_id = auth.uid());
revoke all on public.admins from anon;

-- =====================================================================
-- FUNCIONES DEL ADMINISTRADOR (respetan la seguridad de arriba)
-- =====================================================================
create or replace function public.hoy() returns date language sql stable as $$
  select (now() at time zone 'Europe/Madrid')::date
$$;

-- Crea en el calendario todas las clases de una serie que falten
create or replace function public.serie_generar(p_serie uuid, p_desde date default null)
returns int language plpgsql set search_path = public as $$
declare s public.series; d date; n int := 0; cid uuid;
begin
  if not public.is_admin() then raise exception 'No autorizado'; end if;
  select * into s from public.series where id = p_serie;
  d := greatest(s.desde, coalesce(p_desde, s.desde));
  d := d + ((s.dia_semana - extract(isodow from d)::int + 7) % 7);
  while d <= s.hasta loop
    insert into public.clases (serie_id, profesor_id, instrumento, modalidad, fecha, hora, duracion, tipo)
    values (s.id, s.profesor_id, s.instrumento, s.modalidad, d, s.hora, s.duracion, 'semanal')
    on conflict (serie_id, fecha) where serie_id is not null do nothing
    returning id into cid;
    if cid is not null then
      insert into public.clase_alumnos (clase_id, alumno_id)
      select cid, alumno_id from public.series_alumnos where serie_id = s.id
      on conflict do nothing;
      n := n + 1;
    end if;
    cid := null;
    d := d + 7;
  end loop;
  return n;
end $$;

-- Añade un alumno a una clase que se repite, desde una fecha
create or replace function public.serie_anadir_alumno(p_serie uuid, p_alumno uuid, p_desde date)
returns void language plpgsql set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'No autorizado'; end if;
  insert into public.series_alumnos (serie_id, alumno_id) values (p_serie, p_alumno) on conflict do nothing;
  insert into public.clase_alumnos (clase_id, alumno_id)
  select id, p_alumno from public.clases where serie_id = p_serie and fecha >= p_desde
  on conflict do nothing;
end $$;

-- Quita un alumno de una clase que se repite, desde una fecha
create or replace function public.serie_quitar_alumno(p_serie uuid, p_alumno uuid, p_desde date)
returns void language plpgsql set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'No autorizado'; end if;
  delete from public.series_alumnos where serie_id = p_serie and alumno_id = p_alumno;
  delete from public.clase_alumnos ca using public.clases c
   where ca.clase_id = c.id and c.serie_id = p_serie and ca.alumno_id = p_alumno
     and c.fecha >= p_desde and ca.asistencia = 'pendiente';
end $$;

-- Cambia una clase que se repite "desde esta fecha en adelante"
create or replace function public.serie_editar(p_serie uuid, p_desde date, p_dia int, p_hora time,
  p_duracion int, p_profesor uuid, p_instrumento text, p_hasta date)
returns int language plpgsql set search_path = public as $$
declare s public.series; nueva uuid;
begin
  if not public.is_admin() then raise exception 'No autorizado'; end if;
  select * into s from public.series where id = p_serie;
  if p_desde <= s.desde then
    -- toda la serie
    delete from public.clases c where c.serie_id = p_serie and c.fecha >= p_desde and c.estado = 'programada'
      and not exists (select 1 from public.clase_alumnos ca where ca.clase_id = c.id and ca.asistencia <> 'pendiente');
    update public.series set dia_semana = p_dia, hora = p_hora, duracion = p_duracion, profesor_id = p_profesor,
      instrumento = p_instrumento, hasta = p_hasta where id = p_serie;
    update public.clases set hora = p_hora, duracion = p_duracion, profesor_id = p_profesor, instrumento = p_instrumento
      where serie_id = p_serie and fecha >= p_desde;
    perform public.serie_generar(p_serie, p_desde);
    return 1;
  end if;
  -- corta la serie y crea otra nueva desde p_desde
  insert into public.series (profesor_id, instrumento, modalidad, dia_semana, hora, duracion, desde, hasta)
  values (p_profesor, p_instrumento, s.modalidad, p_dia, p_hora, p_duracion, p_desde, p_hasta) returning id into nueva;
  insert into public.series_alumnos (serie_id, alumno_id) select nueva, alumno_id from public.series_alumnos where serie_id = p_serie;
  delete from public.clases c where c.serie_id = p_serie and c.fecha >= p_desde and c.estado = 'programada'
    and not exists (select 1 from public.clase_alumnos ca where ca.clase_id = c.id and ca.asistencia <> 'pendiente');
  update public.clases set serie_id = nueva, hora = p_hora, duracion = p_duracion, profesor_id = p_profesor, instrumento = p_instrumento
    where serie_id = p_serie and fecha >= p_desde;
  update public.series set hasta = p_desde - 1 where id = p_serie;
  perform public.serie_generar(nueva, p_desde);
  return 2;
end $$;

-- Borra una clase que se repite desde una fecha (las ya dadas se quedan)
create or replace function public.serie_borrar(p_serie uuid, p_desde date)
returns void language plpgsql set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'No autorizado'; end if;
  delete from public.clases c where c.serie_id = p_serie and c.fecha >= p_desde
    and not exists (select 1 from public.clase_alumnos ca where ca.clase_id = c.id and ca.asistencia <> 'pendiente');
  update public.series set hasta = p_desde - 1 where id = p_serie;
  delete from public.series where id = p_serie and hasta < desde;
end $$;

-- Crea los cobros del mes para todos los alumnos activos que no lo tengan
create or replace function public.generar_cobros(p_mes text)
returns int language plpgsql set search_path = public as $$
declare a record; n int := 0; aj public.ajustes;
  meses text[] := array['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
begin
  if not public.is_admin() then raise exception 'No autorizado'; end if;
  select * into aj from public.ajustes where id = 1;
  for a in select * from public.alumnos where activo loop
    if not exists (select 1 from public.pagos where alumno_id = a.id and mes = p_mes and tipo = 'mensualidad') then
      insert into public.pagos (alumno_id, alumno_nombre, profesor_id, tipo, concepto, mes, importe)
      values (a.id, a.nombre, a.profesor_id, 'mensualidad',
        'Clases de ' || lower(coalesce(nullif(a.instrumento,''),'música')) || ' · ' || meses[split_part(p_mes,'-',2)::int] || ' ' || split_part(p_mes,'-',1),
        p_mes,
        coalesce(a.cuota, case when a.modalidad = 'grupal' then aj.cuota_grupal else aj.cuota_individual end));
      n := n + 1;
    end if;
  end loop;
  return n;
end $$;

-- Pone número de factura a un pago (si no lo tiene)
create or replace function public.emitir_factura(p_pago uuid)
returns text language plpgsql set search_path = public as $$
declare f text; aj public.ajustes;
begin
  if not public.is_admin() then raise exception 'No autorizado'; end if;
  select factura into f from public.pagos where id = p_pago;
  if f is not null then return f; end if;
  update public.ajustes set siguiente_factura = siguiente_factura + 1 where id = 1 returning * into aj;
  f := coalesce(nullif(aj.serie,''), extract(year from public.hoy())::text || '-') || lpad((aj.siguiente_factura - 1)::text, 4, '0');
  update public.pagos set factura = f, factura_fecha = public.hoy() where id = p_pago;
  return f;
end $$;

-- =====================================================================
-- PÁGINA PÚBLICA DE CONFIRMACIÓN (solo con el enlace secreto de esa clase)
-- =====================================================================
create or replace function public.confirmacion_ver(p_token uuid)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'alumno', split_part(a.nombre, ' ', 1),
    'instrumento', c.instrumento,
    'fecha', c.fecha, 'hora', to_char(c.hora, 'HH24:MI'),
    'profesor', split_part(coalesce(p.nombre, ''), ' ', 1),
    'estado', c.estado, 'respuesta', ca.respuesta,
    'pasada', c.fecha < public.hoy())
  from public.clase_alumnos ca
  join public.clases c on c.id = ca.clase_id
  join public.alumnos a on a.id = ca.alumno_id
  left join public.profesores p on p.id = c.profesor_id
  where ca.token = p_token
$$;

create or replace function public.confirmacion_responder(p_token uuid, p_respuesta text)
returns json language plpgsql security definer set search_path = public as $$
declare ok int;
begin
  if p_respuesta not in ('si','no') then raise exception 'Respuesta no válida'; end if;
  update public.clase_alumnos ca set respuesta = p_respuesta, respuesta_at = now()
    from public.clases c
   where ca.token = p_token and c.id = ca.clase_id and c.fecha >= public.hoy() and c.estado = 'programada';
  get diagnostics ok = row_count;
  if ok = 0 then raise exception 'Esta clase ya no admite respuesta'; end if;
  return public.confirmacion_ver(p_token);
end $$;

-- =====================================================================
-- VISTA DEL PROFESOR (entra con su código)
-- =====================================================================
create or replace function public.profesor_vista(p_codigo text, p_mes text default null)
returns json language plpgsql stable security definer set search_path = public as $$
declare pr public.profesores; aj public.ajustes; m text; res json;
begin
  select * into pr from public.profesores where codigo = upper(trim(p_codigo)) and activo;
  if pr.id is null then perform pg_sleep(1); return null; end if;
  select * into aj from public.ajustes where id = 1;
  m := coalesce(p_mes, to_char(public.hoy(), 'YYYY-MM'));
  select json_build_object(
    'profesor', pr.nombre,
    'mes', m,
    'porcentaje', coalesce(pr.porcentaje, aj.porcentaje_profesor),
    'cobrado', coalesce((select sum(importe) from public.pagos where profesor_id = pr.id and mes = m and pagado), 0),
    'pagado_a_ti', coalesce((select sum(importe) from public.liquidaciones where profesor_id = pr.id and mes = m), 0),
    'alumnos', coalesce((select json_agg(json_build_object('nombre', a.nombre, 'instrumento', a.instrumento,
        'modalidad', a.modalidad, 'tutor', a.tutor) order by a.instrumento, a.nombre)
      from public.alumnos a where a.profesor_id = pr.id and a.activo), '[]'::json),
    'clases', coalesce((select json_agg(json_build_object('id', c.id, 'fecha', c.fecha, 'hora', to_char(c.hora,'HH24:MI'),
        'duracion', c.duracion, 'instrumento', c.instrumento, 'tipo', c.tipo, 'estado', c.estado,
        'alumnos', (select coalesce(json_agg(json_build_object('id', ca.id, 'nombre', a.nombre, 'asistencia', ca.asistencia,
            'respuesta', ca.respuesta) order by a.nombre), '[]'::json)
          from public.clase_alumnos ca join public.alumnos a on a.id = ca.alumno_id where ca.clase_id = c.id))
        order by c.fecha, c.hora)
      from public.clases c where c.profesor_id = pr.id and c.fecha between public.hoy() - 7 and public.hoy() + 21), '[]'::json)
  ) into res;
  return res;
end $$;

create or replace function public.profesor_marcar(p_codigo text, p_clase_alumno uuid, p_asistencia text)
returns void language plpgsql security definer set search_path = public as $$
declare ok int;
begin
  if p_asistencia not in ('pendiente','asistio','falta') then raise exception 'No válido'; end if;
  update public.clase_alumnos ca set asistencia = p_asistencia
    from public.clases c, public.profesores p
   where ca.id = p_clase_alumno and c.id = ca.clase_id and p.id = c.profesor_id
     and p.codigo = upper(trim(p_codigo)) and p.activo and c.fecha <= public.hoy();
  get diagnostics ok = row_count;
  if ok = 0 then raise exception 'No autorizado'; end if;
end $$;

-- Quién puede llamar a cada función
revoke execute on all functions in schema public from public, anon;
grant execute on function public.is_admin(), public.hoy(), public.serie_generar(uuid, date),
  public.serie_anadir_alumno(uuid, uuid, date), public.serie_quitar_alumno(uuid, uuid, date),
  public.serie_editar(uuid, date, int, time, int, uuid, text, date), public.serie_borrar(uuid, date),
  public.generar_cobros(text), public.emitir_factura(uuid) to authenticated;
grant execute on function public.confirmacion_ver(uuid), public.confirmacion_responder(uuid, text),
  public.profesor_vista(text, text), public.profesor_marcar(text, uuid, text), public.hoy() to anon, authenticated;

-- =====================================================================
-- Tú eres el administrador: los usuarios creados en Authentication pasan a admin.
-- =====================================================================
insert into public.admins (user_id) select id from auth.users on conflict do nothing;

select 'Listo. Administradores: ' || count(*) as resultado from public.admins;
