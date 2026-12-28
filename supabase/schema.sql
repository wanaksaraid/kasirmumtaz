-- =====================================================================
--  KASIR MUMTAZ CHICKEN: struktur database Supabase
--  Cara pakai: Supabase > SQL Editor > New query > tempel semua > Run
--  Aman dijalankan ulang, juga untuk memperbarui versi lama.
--  Data penjualan dan menu yang sudah diubah tidak akan terhapus.
-- =====================================================================

-- ---------- TABEL ----------
create table if not exists public.profil (
  id     uuid primary key default gen_random_uuid(),
  nama   text not null,
  email  text,
  peran  text not null default 'kasir' check (peran in ('pemilik','kasir')),
  aktif  boolean not null default false,
  dibuat timestamptz not null default now()
);

-- Kasir yang masuk pakai kode tidak punya akun email, jadi tidak lagi terikat ke auth.users
alter table public.profil drop constraint if exists profil_id_fkey;
alter table public.profil alter column id set default gen_random_uuid();

-- Tiga tabel ini tidak bisa dibaca dari website sama sekali
create extension if not exists pgcrypto with schema extensions;
create table if not exists public.kode_kasir (
  profil_id uuid primary key references public.profil(id) on delete cascade,
  kode      text not null,           -- tersimpan teracak, tidak bisa dibaca ulang
  diubah    timestamptz not null default now()
);
create table if not exists public.sesi_kasir (
  token     bytea primary key,
  profil_id uuid not null references public.profil(id) on delete cascade,
  berakhir  timestamptz not null
);
create table if not exists public.kode_gagal (
  waktu timestamptz not null default now(),
  ip    text not null default ''
);

create table if not exists public.menu (
  id       uuid primary key default gen_random_uuid(),
  nama     text not null,
  kategori text not null,
  isi      text not null default '',
  harga    integer not null check (harga >= 0),
  potongan text[] not null default '{}',
  foto     text not null default '',
  tersedia boolean not null default true,
  arsip    boolean not null default false,
  urutan   integer not null default 100
);

create or replace function public.hari_ini() returns date
language sql stable set search_path = '' as
$$ select (now() at time zone 'Asia/Jakarta')::date $$;

create table if not exists public.transaksi (
  id           uuid primary key,
  nomor        text not null unique,
  tanggal      date not null default public.hari_ini(),
  waktu        timestamptz not null default now(),
  kasir_id     uuid not null references public.profil(id),
  tipe         text not null check (tipe in ('Makan di sini','Bawa pulang','Pesan antar')),
  metode       text not null check (metode in ('Tunai','QRIS','Transfer')),
  pelanggan    text not null default '',
  catatan      text not null default '',
  subtotal     integer not null,
  diskon       integer not null default 0,
  total        integer not null,
  dibayar      integer not null,
  kembalian    integer not null,
  batal        boolean not null default false,
  batal_oleh   uuid references public.profil(id),
  batal_alasan text
);
alter table public.transaksi add column if not exists telepon text not null default '';
create index if not exists transaksi_tanggal on public.transaksi(tanggal, waktu);

create table if not exists public.transaksi_item (
  id           bigint generated always as identity primary key,
  transaksi_id uuid not null references public.transaksi(id) on delete cascade,
  menu_id      uuid references public.menu(id) on delete set null,
  nama         text not null,
  potongan     text not null default '',
  harga        integer not null,
  qty          integer not null check (qty > 0)
);
create index if not exists item_transaksi on public.transaksi_item(transaksi_id);

create table if not exists public.kas (
  id           uuid primary key,
  jenis        text not null check (jenis in ('pemasukan','pengeluaran','belanja')),
  kategori     text not null,
  keterangan   text not null default '',
  banyaknya    text not null default '',
  jumlah       integer not null check (jumlah > 0),
  metode       text not null default 'Tunai' check (metode in ('Tunai','Non-tunai')),
  tanggal      date not null default public.hari_ini(),
  waktu        timestamptz not null default now(),
  kasir_id     uuid not null references public.profil(id),
  batal        boolean not null default false,
  batal_oleh   uuid references public.profil(id),
  batal_alasan text
);
create index if not exists kas_tanggal on public.kas(tanggal, waktu);

create table if not exists public.stok (
  tanggal  date not null default public.hari_ini(),
  potongan text not null,
  siap     integer not null default 0 check (siap >= 0),
  rusak    integer not null default 0 check (rusak >= 0),
  oleh     uuid references public.profil(id),
  primary key (tanggal, potongan)
);

create table if not exists public.laci (
  tanggal     date primary key,
  modal       integer not null check (modal >= 0),
  buka_oleh   uuid not null references public.profil(id),
  buka_waktu  timestamptz not null default now(),
  fisik       integer check (fisik >= 0),
  seharusnya  integer,
  catatan     text not null default '',
  tutup_oleh  uuid references public.profil(id),
  tutup_waktu timestamptz
);

-- ---------- SIAPA YANG BOLEH APA ----------
-- Siapa yang sedang memakai website: akun email, atau kasir yang masuk pakai kode
create or replace function public.akun_id() returns uuid
language sql stable security definer set search_path = '' as $$
  select coalesce(auth.uid(), (
    select s.profil_id from public.sesi_kasir s
    where s.berakhir > now()
      and s.token = sha256(convert_to(nullif(current_setting('request.headers', true), '')::json->>'x-sesi-kasir', 'UTF8'))))
$$;

create or replace function public.akun_aktif() returns boolean
language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.profil where id = public.akun_id() and aktif) $$;

create or replace function public.akun_pemilik() returns boolean
language sql stable security definer set search_path = '' as
$$ select exists (select 1 from public.profil where id = public.akun_id() and aktif and peran = 'pemilik') $$;

-- Akun pertama otomatis jadi pemilik. Akun berikutnya kasir nonaktif
-- sampai pemilik mengaktifkannya dari halaman "Akun kasir".
create or replace function public.akun_baru() returns trigger
language plpgsql security definer set search_path = '' as $$
declare pertama boolean;
begin
  perform pg_advisory_xact_lock(7001);
  select not exists (select 1 from public.profil) into pertama;
  insert into public.profil (id, nama, email, peran, aktif)
  values (new.id, split_part(coalesce(new.email,'Kasir'),'@',1), new.email,
          case when pertama then 'pemilik' else 'kasir' end, pertama)
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists saat_akun_baru on auth.users;
create trigger saat_akun_baru after insert on auth.users
  for each row execute function public.akun_baru();

-- Kalau akun sudah dibuat sebelum SQL ini dijalankan
insert into public.profil (id, nama, email, peran, aktif)
select u.id, split_part(coalesce(u.email,'Kasir'),'@',1), u.email,
       case when row_number() over (order by u.created_at) = 1
             and not exists (select 1 from public.profil) then 'pemilik' else 'kasir' end,
       row_number() over (order by u.created_at) = 1
             and not exists (select 1 from public.profil)
from auth.users u
where not exists (select 1 from public.profil p where p.id = u.id);

alter table public.profil         enable row level security;
alter table public.menu           enable row level security;
alter table public.transaksi      enable row level security;
alter table public.transaksi_item enable row level security;
alter table public.kas            enable row level security;
alter table public.stok           enable row level security;
alter table public.laci           enable row level security;
alter table public.kode_kasir     enable row level security;
alter table public.sesi_kasir     enable row level security;
alter table public.kode_gagal     enable row level security;

drop policy if exists baca on public.profil;
create policy baca on public.profil for select to anon, authenticated
  using (id = (select public.akun_id()) or (select public.akun_aktif()));

drop policy if exists baca on public.menu;
create policy baca on public.menu for select to anon, authenticated using ((select public.akun_aktif()));
drop policy if exists tambah on public.menu;
create policy tambah on public.menu for insert to authenticated with check ((select public.akun_pemilik()));
drop policy if exists ubah on public.menu;
create policy ubah on public.menu for update to authenticated
  using ((select public.akun_pemilik())) with check ((select public.akun_pemilik()));

-- Kasir melihat data hari ini saja, pemilik melihat semuanya
drop policy if exists baca on public.transaksi;
create policy baca on public.transaksi for select to anon, authenticated
  using ((select public.akun_pemilik()) or ((select public.akun_aktif()) and tanggal = public.hari_ini()));
drop policy if exists baca on public.transaksi_item;
create policy baca on public.transaksi_item for select to anon, authenticated
  using (exists (select 1 from public.transaksi t where t.id = transaksi_id));
drop policy if exists baca on public.kas;
create policy baca on public.kas for select to anon, authenticated
  using ((select public.akun_pemilik()) or ((select public.akun_aktif()) and tanggal = public.hari_ini()));
drop policy if exists baca on public.stok;
create policy baca on public.stok for select to anon, authenticated
  using ((select public.akun_pemilik()) or ((select public.akun_aktif()) and tanggal = public.hari_ini()));
drop policy if exists baca on public.laci;
create policy baca on public.laci for select to anon, authenticated
  using ((select public.akun_pemilik()) or ((select public.akun_aktif()) and tanggal = public.hari_ini()));

-- ---------- PROSES (semua catatan masuk lewat sini, nama kasir tidak bisa dipalsukan) ----------
create or replace function public.buat_transaksi(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  v_id uuid := (p->>'id')::uuid; v_tgl date := public.hari_ini();
  v_sub integer := 0; v_diskon integer := coalesce((p->>'diskon')::integer, 0);
  v_total integer; v_bayar integer; v_no integer; b jsonb; m public.menu; v_qty integer; v_pot text;
begin
  if not public.akun_aktif() then raise exception 'Akun belum aktif'; end if;
  perform pg_advisory_xact_lock(7002);
  -- pengiriman ulang karena sinyal putus tidak membuat transaksi ganda
  if exists (select 1 from public.transaksi where id = v_id and kasir_id = public.akun_id()) then return v_id; end if;
  if jsonb_array_length(coalesce(p->'items','[]')) = 0 then raise exception 'Pesanan masih kosong'; end if;

  for b in select * from jsonb_array_elements(p->'items') loop
    select * into m from public.menu where id = (b->>'menu_id')::uuid and not arsip;
    if not found then raise exception 'Ada menu yang sudah dihapus. Muat ulang halaman.'; end if;
    v_qty := (b->>'qty')::integer; v_pot := coalesce(b->>'potongan','');
    if v_qty is null or v_qty < 1 or v_qty > 500 then raise exception 'Jumlah % tidak valid', m.nama; end if;
    if cardinality(m.potongan) > 0 and not (v_pot = any (m.potongan)) then
      raise exception 'Potongan ayam untuk % belum dipilih', m.nama; end if;
    v_sub := v_sub + m.harga * v_qty;
  end loop;

  if v_diskon < 0 or v_diskon > v_sub then raise exception 'Diskon melebihi total pesanan'; end if;
  v_total := v_sub - v_diskon;
  v_bayar := case when p->>'metode' = 'Tunai' then coalesce((p->>'dibayar')::integer, 0) else v_total end;
  if v_bayar < v_total then raise exception 'Uang yang diterima kurang'; end if;

  select count(*) + 1 into v_no from public.transaksi where tanggal = v_tgl;
  insert into public.transaksi (id, nomor, tanggal, kasir_id, tipe, metode, pelanggan, telepon, catatan,
                                subtotal, diskon, total, dibayar, kembalian)
  values (v_id, 'MC' || to_char(v_tgl,'YYMMDD') || '-' || lpad(v_no::text, 3, '0'), v_tgl, public.akun_id(),
          p->>'tipe', p->>'metode', left(coalesce(p->>'pelanggan',''),80),
          left(regexp_replace(coalesce(p->>'telepon',''), '[^0-9+]', '', 'g'),20), left(coalesce(p->>'catatan',''),300),
          v_sub, v_diskon, v_total, v_bayar, v_bayar - v_total);
  insert into public.transaksi_item (transaksi_id, menu_id, nama, potongan, harga, qty)
  select v_id, mm.id, mm.nama, case when cardinality(mm.potongan) > 0 then i->>'potongan' else '' end,
         mm.harga, (i->>'qty')::integer
  from jsonb_array_elements(p->'items') i join public.menu mm on mm.id = (i->>'menu_id')::uuid;
  return v_id;
end $$;

create or replace function public.catat_kas(p jsonb) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid := (p->>'id')::uuid;
        v_tgl date := coalesce((p->>'tanggal')::date, public.hari_ini());
begin
  if not public.akun_aktif() then raise exception 'Akun belum aktif'; end if;
  if v_tgl > public.hari_ini() then raise exception 'Tanggal belum terjadi'; end if;
  if v_tgl <> public.hari_ini() and not public.akun_pemilik() then
    raise exception 'Kasir hanya bisa mencatat untuk hari ini'; end if;
  insert into public.kas (id, jenis, kategori, keterangan, banyaknya, jumlah, metode, tanggal, kasir_id)
  values (v_id, p->>'jenis', left(p->>'kategori',60), left(coalesce(p->>'keterangan',''),200),
          left(coalesce(p->>'banyaknya',''),40), (p->>'jumlah')::integer, p->>'metode', v_tgl, public.akun_id())
  on conflict (id) do nothing;
  return v_id;
end $$;

-- Catatan tidak pernah dihapus, hanya dibatalkan, supaya jejaknya tetap ada
create or replace function public.batalkan(p_tabel text, p_id uuid, p_alasan text) returns void
language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  if not public.akun_aktif() then raise exception 'Akun belum aktif'; end if;
  if coalesce(trim(p_alasan),'') = '' then raise exception 'Alasan pembatalan harus diisi'; end if;
  if p_tabel = 'transaksi' then
    update public.transaksi set batal = true, batal_oleh = public.akun_id(), batal_alasan = left(p_alasan,200)
    where id = p_id and not batal
      and (public.akun_pemilik() or (kasir_id = public.akun_id() and tanggal = public.hari_ini()));
  elsif p_tabel = 'kas' then
    update public.kas set batal = true, batal_oleh = public.akun_id(), batal_alasan = left(p_alasan,200)
    where id = p_id and not batal
      and (public.akun_pemilik() or (kasir_id = public.akun_id() and tanggal = public.hari_ini()));
  else raise exception 'Tabel tidak dikenal'; end if;
  get diagnostics n = row_count;
  if n = 0 then raise exception 'Hanya pemilik atau kasir yang mencatat yang bisa membatalkan'; end if;
end $$;

create or replace function public.atur_stok(p_potongan text, p_siap integer, p_rusak integer) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.akun_aktif() then raise exception 'Akun belum aktif'; end if;
  insert into public.stok (tanggal, potongan, siap, rusak, oleh)
  values (public.hari_ini(), p_potongan, p_siap, p_rusak, public.akun_id())
  on conflict (tanggal, potongan) do update set siap = excluded.siap, rusak = excluded.rusak, oleh = excluded.oleh;
end $$;

create or replace function public.buka_laci(p_modal integer) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.akun_aktif() then raise exception 'Akun belum aktif'; end if;
  insert into public.laci (tanggal, modal, buka_oleh) values (public.hari_ini(), p_modal, public.akun_id())
  on conflict (tanggal) do update set modal = excluded.modal, buka_oleh = excluded.buka_oleh
  where public.laci.tutup_waktu is null;
end $$;

create or replace function public.tutup_laci(p_fisik integer, p_catatan text) returns void
language plpgsql security definer set search_path = '' as $$
declare t date := public.hari_ini(); l public.laci; v integer;
begin
  if not public.akun_aktif() then raise exception 'Akun belum aktif'; end if;
  select * into l from public.laci where tanggal = t for update;
  if not found then raise exception 'Isi modal awal dulu'; end if;
  if l.tutup_waktu is not null and not public.akun_pemilik() then
    raise exception 'Kas sudah ditutup. Hanya pemilik yang bisa mengubahnya.'; end if;
  select l.modal
    + coalesce((select sum(total) from public.transaksi where tanggal = t and not batal and metode = 'Tunai'),0)
    + coalesce((select sum(case when jenis = 'pemasukan' then jumlah else -jumlah end)
                from public.kas where tanggal = t and not batal and metode = 'Tunai'),0) into v;
  update public.laci set fisik = p_fisik, seharusnya = v, catatan = left(coalesce(p_catatan,''),300),
         tutup_oleh = public.akun_id(), tutup_waktu = now() where tanggal = t;
end $$;

create or replace function public.atur_akun(p_id uuid, p_nama text, p_peran text, p_aktif boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.akun_pemilik() then raise exception 'Hanya pemilik yang bisa mengatur akun'; end if;
  if p_id = public.akun_id() and (p_peran <> 'pemilik' or not p_aktif) then
    raise exception 'Akun pemilik yang sedang dipakai tidak bisa dinonaktifkan'; end if;
  if p_peran = 'pemilik' and exists (select 1 from public.kode_kasir where profil_id = p_id) then
    raise exception 'Pemilik harus masuk pakai email dan kata sandi, bukan kode'; end if;
  update public.profil set nama = left(trim(p_nama),60), peran = p_peran, aktif = p_aktif where id = p_id;
  if not p_aktif then delete from public.sesi_kasir where profil_id = p_id; end if;
end $$;

-- ---------- MASUK PAKAI KODE ----------
-- p_id kosong = kasir baru, p_id terisi = ganti kode kasir itu
create or replace function public.atur_kode(p_id uuid, p_nama text, p_kode text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare v_id uuid := p_id;
begin
  if not public.akun_pemilik() then raise exception 'Hanya pemilik yang bisa membuat kode'; end if;
  if p_kode is null or p_kode !~ '^[0-9]{6,8}$' then raise exception 'Kode harus 6 sampai 8 angka'; end if;
  if p_kode ~ '^(.)\1+$' or strpos('01234567890', p_kode) > 0 or strpos('09876543210', p_kode) > 0 then
    raise exception 'Kode terlalu mudah ditebak. Pakai angka yang lebih acak.'; end if;
  perform pg_advisory_xact_lock(7003);
  if exists (select 1 from public.kode_kasir k where k.profil_id is distinct from p_id
             and k.kode = extensions.crypt(p_kode, k.kode)) then
    raise exception 'Kode ini tidak bisa dipakai. Pilih kode lain.'; end if;
  if v_id is null then
    if coalesce(trim(p_nama),'') = '' then raise exception 'Nama kasir harus diisi'; end if;
    insert into public.profil (nama, peran, aktif) values (left(trim(p_nama),60), 'kasir', true) returning id into v_id;
  elsif not exists (select 1 from public.profil where id = v_id and peran = 'kasir') then
    raise exception 'Kode hanya untuk akun kasir'; end if;
  insert into public.kode_kasir (profil_id, kode) values (v_id, extensions.crypt(p_kode, extensions.gen_salt('bf', 8)))
  on conflict (profil_id) do update set kode = excluded.kode, diubah = now();
  delete from public.sesi_kasir where profil_id = v_id;   -- perangkat lama harus masuk lagi
  return v_id;
end $$;

-- Salah kode dibatasi: 5 kali per jaringan dalam 15 menit, 30 kali per jam untuk semuanya.
-- Hasilnya dikembalikan sebagai data, bukan error, supaya catatan salah kode tetap tersimpan.
create or replace function public.masuk_kode(p_kode text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare h json := nullif(current_setting('request.headers', true), '')::json;
        v_ip text := coalesce(h->>'cf-connecting-ip', trim(split_part(h->>'x-forwarded-for', ',', 1)), '');
        v_id uuid; v_token text; v_akhir timestamptz := now() + interval '14 hours';
begin
  perform pg_advisory_xact_lock(7003);
  delete from public.kode_gagal where waktu < now() - interval '1 hour';
  delete from public.sesi_kasir where berakhir < now();
  if (select count(*) from public.kode_gagal where ip = v_ip and waktu > now() - interval '15 minutes') >= 5
     or (select count(*) from public.kode_gagal) >= 30 then
    return jsonb_build_object('pesan', 'Terlalu banyak salah kode. Tunggu 15 menit, atau minta pemilik masuk pakai email.'); end if;
  if p_kode ~ '^[0-9]{6,8}$' then
    select p.id into v_id from public.kode_kasir k join public.profil p on p.id = k.profil_id
    where p.aktif and p.peran = 'kasir' and k.kode = extensions.crypt(p_kode, k.kode);
  end if;
  if v_id is null then
    insert into public.kode_gagal (ip) values (v_ip);
    return jsonb_build_object('pesan', 'Kode salah atau kasirnya sedang dinonaktifkan.'); end if;
  v_token := encode(extensions.gen_random_bytes(32), 'hex');
  insert into public.sesi_kasir (token, profil_id, berakhir) values (sha256(convert_to(v_token, 'UTF8')), v_id, v_akhir);
  return jsonb_build_object('token', v_token);
end $$;

create or replace function public.keluar_kode() returns void
language sql security definer set search_path = '' as $$
  delete from public.sesi_kasir
  where token = sha256(convert_to(nullif(current_setting('request.headers', true), '')::json->>'x-sesi-kasir', 'UTF8'))
$$;

create or replace function public.akun_saya() returns jsonb
language sql stable security definer set search_path = '' as
$$ select to_jsonb(p) from public.profil p where p.id = public.akun_id() $$;

-- ---------- HAK AKSES ----------
-- "anon" di sini adalah kasir berkode. Tanpa kode yang sah, aturan di atas tidak memberi data apa pun.
revoke all on public.profil, public.menu, public.transaksi, public.transaksi_item, public.kas, public.stok,
              public.laci, public.kode_kasir, public.sesi_kasir, public.kode_gagal from anon, authenticated;
grant usage on schema public to anon, authenticated;
grant select on public.profil, public.menu, public.transaksi, public.transaksi_item,
                public.kas, public.stok, public.laci to anon, authenticated;
grant insert, update on public.menu to authenticated;

revoke execute on function public.hari_ini(), public.akun_id(), public.akun_aktif(), public.akun_pemilik(), public.akun_baru(),
  public.buat_transaksi(jsonb), public.catat_kas(jsonb), public.batalkan(text,uuid,text),
  public.atur_stok(text,integer,integer), public.buka_laci(integer), public.tutup_laci(integer,text),
  public.atur_akun(uuid,text,text,boolean), public.atur_kode(uuid,text,text), public.masuk_kode(text),
  public.keluar_kode(), public.akun_saya() from public, anon, authenticated;
grant execute on function public.hari_ini(), public.akun_id(), public.akun_aktif(), public.akun_pemilik(),
  public.buat_transaksi(jsonb), public.catat_kas(jsonb), public.batalkan(text,uuid,text),
  public.atur_stok(text,integer,integer), public.buka_laci(integer), public.tutup_laci(integer,text),
  public.masuk_kode(text), public.keluar_kode(), public.akun_saya() to anon, authenticated;
grant execute on function public.atur_akun(uuid,text,text,boolean), public.atur_kode(uuid,text,text) to authenticated;

-- ---------- UPDATE LANGSUNG ANTAR PERANGKAT ----------
do $$ declare t text; begin
  foreach t in array array['transaksi','kas','stok','menu'] loop
    begin execute format('alter publication supabase_realtime add table public.%I', t);
    exception when duplicate_object or undefined_object then null; end;
  end loop;
end $$;

-- ---------- MENU AWAL (hanya diisi kalau tabel menu masih kosong) ----------
insert into public.menu (nama, kategori, isi, harga, potongan, foto, urutan)
select * from (values
  ('Paket Hemat 1','Menu Paketan','1 ayam + nasi',10000,array['Sayap'],'hemat1',10),
  ('Paket Hemat 2','Menu Paketan','1 ayam + nasi',12000,array['Dada','Paha Atas','Paha Bawah'],'hemat2',20),
  ('Paket Geprek 1','Menu Geprekan','Ayam + nasi + sambal',11000,array['Sayap'],'geprek',30),
  ('Paket Geprek 2','Menu Geprekan','Ayam + nasi + sambal',13000,array['Dada','Paha Atas','Paha Bawah'],'geprek',40),
  ('Spicy 1','Special Sauce','Ayam + nasi + spicy sauce',13000,array['Sayap'],'spicy',50),
  ('Spicy 2','Special Sauce','Ayam + nasi + spicy sauce',15000,array['Dada','Paha Atas','Paha Bawah'],'spicy',60),
  ('Chicken Gulai','Special Sauce','Ayam + nasi + gulai sauce',15000,array['Sayap'],'gulai',70),
  ('Blackpepper','Special Sauce','Ayam + nasi + blackpepper',15000,array['Sayap','Dada','Paha Atas','Paha Bawah'],'blackpepper',80),
  ('Paket Kebuli','Spesial Menu','Ayam + nasi kebuli + sambal + acar',15000,array['Sayap','Dada','Paha Atas','Paha Bawah'],'kebuli',90)
) v(nama,kategori,isi,harga,potongan,foto,urutan)
where not exists (select 1 from public.menu);

-- ---------- ALA CARTE DAN MINUMAN ----------
-- Nomor id tetap, jadi menu yang sudah kamu ubah atau hapus tidak muncul lagi saat SQL dijalankan ulang
insert into public.menu (id, nama, kategori, harga, potongan, urutan) values
  ('a1a00000-0000-4000-8000-000000000001','Ayam Original','Ala Carte',9000,array['Dada','Paha Atas','Paha Bawah'],100),
  ('a1a00000-0000-4000-8000-000000000002','Ayam Original Sayap','Ala Carte',7000,array['Sayap'],110),
  ('a1a00000-0000-4000-8000-000000000003','Ayam Geprek','Ala Carte',10000,array['Dada','Paha Atas','Paha Bawah'],120),
  ('a1a00000-0000-4000-8000-000000000004','Ayam Geprek Sayap','Ala Carte',8000,array['Sayap'],130),
  ('a1a00000-0000-4000-8000-000000000005','Nasi','Ala Carte',3000,'{}',140),
  ('a1a00000-0000-4000-8000-000000000006','Le Minerale','Minuman',3500,'{}',150),
  ('a1a00000-0000-4000-8000-000000000007','Nutrisari','Minuman',3500,'{}',160),
  ('a1a00000-0000-4000-8000-000000000008','Good Day','Minuman',4000,'{}',170),
  ('a1a00000-0000-4000-8000-000000000009','Tea Jus','Minuman',2000,'{}',180),
  ('a1a00000-0000-4000-8000-000000000010','Putih Dingin','Minuman',1000,'{}',190),
  ('a1a00000-0000-4000-8000-000000000011','Es Teh','Minuman',3000,'{}',200)
on conflict (id) do nothing;
