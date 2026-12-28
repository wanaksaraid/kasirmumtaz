/* Lapisan data: satu antarmuka, dua sumber (Supabase atau data contoh di browser). */
(function () {
  const C = window.KASIR_CONFIG;
  const TZ = 'Asia/Jakarta';
  const tgl = (d = new Date()) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
  const geser = (s, n) => { const d = new Date(s + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const uid = () => crypto.randomUUID ? crypto.randomUUID() : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, c => (+c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> +c / 4).toString(16));
  window.Waktu = { TZ, tgl, geser, uid };

  /* ================= SUPABASE ================= */
  function sumberSupabase() {
    let token = null, memori = null;
    const simpanToken = t => { token = memori = t; try { t ? localStorage.setItem('kasir-sesi', t) : localStorage.removeItem('kasir-sesi'); } catch (e) { /* tetap jalan sampai halaman ditutup */ } };
    try { token = localStorage.getItem('kasir-sesi'); } catch (e) { token = memori; }
    // Kasir berkode dikenali database lewat header ini
    const sb = window.supabase.createClient(C.SUPABASE_URL, C.SUPABASE_KEY, { global: { fetch: (url, o = {}) => {
      const h = new Headers(o.headers); if (token && String(url).includes('/rest/v1/')) h.set('x-sesi-kasir', token);
      return fetch(url, { ...o, headers: h });
    } } });
    const ok = r => {
      if (r.error) {
        const m = r.error.message || '';
        if (token && /belum aktif/.test(m)) throw new Error('Waktu masuk sudah habis. Keluar, lalu masukkan kode lagi. Pesananmu tetap tersimpan.');
        throw new Error(/fetch|network/i.test(m) ? 'Tidak tersambung ke internet. Data belum tersimpan, coba lagi.' : m);
      }
      return r.data;
    };
    // Supabase membatasi 1000 baris per permintaan, jadi diambil per halaman
    const semua = async buat => {
      const hasil = [];
      for (let i = 0; ; i += 1000) {
        const b = ok(await buat().range(i, i + 999));
        hasil.push(...b);
        if (b.length < 1000) return hasil;
      }
    };
    return {
      demo: false,
      pakaiKode: () => !!token,
      async masukKode(kode) {
        await sb.auth.signOut({ scope: 'local' }); simpanToken(null);
        const r = await sb.rpc('masuk_kode', { p_kode: kode });
        if (r.error && r.error.code === 'PGRST202') throw new Error('Masuk pakai kode belum aktif. Jalankan schema.sql terbaru di Supabase dulu.');
        const h = ok(r); if (!h.token) throw new Error(h.pesan);
        simpanToken(h.token); return this.user();
      },
      async user() {
        if (token) { const p = ok(await sb.rpc('akun_saya')); if (!p) simpanToken(null); return p; }
        const { data } = await sb.auth.getSession();
        if (!data.session) return null;
        const p = ok(await sb.from('profil').select('*').eq('id', data.session.user.id).maybeSingle());
        return p || { id: data.session.user.id, nama: data.session.user.email, peran: 'kasir', aktif: false };
      },
      async masuk(email, sandi) {
        simpanToken(null);
        const { error } = await sb.auth.signInWithPassword({ email, password: sandi });
        if (error) throw new Error(/invalid login/i.test(error.message) ? 'Email atau kata sandi salah.' : /fetch|network/i.test(error.message) ? 'Tidak tersambung ke internet. Coba lagi.' : error.message);
        return this.user();
      },
      async keluar() { if (token) { await sb.rpc('keluar_kode'); simpanToken(null); } else await sb.auth.signOut({ scope: 'local' }); },
      menu: async () => ok(await sb.from('menu').select('*').eq('arsip', false).order('urutan')),
      simpanMenu: async m => { ok(m.id ? await sb.from('menu').update(m).eq('id', m.id) : await sb.from('menu').insert(m)); },
      jual: async p => {
        const id = ok(await sb.rpc('buat_transaksi', { p }));
        return ok(await sb.from('transaksi').select('*, item:transaksi_item(*)').eq('id', id).single());
      },
      async ambil(dari, sampai) {
        const [trx, kas] = await Promise.all([
          semua(() => sb.from('transaksi').select('*, item:transaksi_item(*)').gte('tanggal', dari).lte('tanggal', sampai).order('waktu').order('id')),
          semua(() => sb.from('kas').select('*').gte('tanggal', dari).lte('tanggal', sampai).order('waktu').order('id'))
        ]);
        return { trx, kas };
      },
      catat: async p => { ok(await sb.rpc('catat_kas', { p })); },
      batalkan: async (tabel, id, alasan) => { ok(await sb.rpc('batalkan', { p_tabel: tabel, p_id: id, p_alasan: alasan })); },
      stok: async t => ok(await sb.from('stok').select('*').eq('tanggal', t)),
      aturStok: async (potongan, siap, rusak) => { ok(await sb.rpc('atur_stok', { p_potongan: potongan, p_siap: siap, p_rusak: rusak })); },
      laci: async t => ok(await sb.from('laci').select('*').eq('tanggal', t).maybeSingle()),
      bukaLaci: async modal => { ok(await sb.rpc('buka_laci', { p_modal: modal })); },
      tutupLaci: async (fisik, catatan) => { ok(await sb.rpc('tutup_laci', { p_fisik: fisik, p_catatan: catatan })); },
      akun: async () => ok(await sb.from('profil').select('*').order('dibuat')),
      aturAkun: async a => { ok(await sb.rpc('atur_akun', { p_id: a.id, p_nama: a.nama, p_peran: a.peran, p_aktif: a.aktif })); },
      aturKode: async (id, nama, kode) => { ok(await sb.rpc('atur_kode', { p_id: id, p_nama: nama, p_kode: kode })); },
      pantau(cb) {
        // Update langsung hanya untuk akun email, kasir berkode memeriksa tiap 30 detik
        if (token) { const t = setInterval(() => { if (!document.hidden) cb('transaksi'); }, 30000); return () => clearInterval(t); }
        const k = sb.channel('kasir');
        ['transaksi', 'kas', 'stok', 'menu'].forEach(table => k.on('postgres_changes', { event: '*', schema: 'public', table }, () => cb(table)));
        k.subscribe();
        return () => sb.removeChannel(k);
      }
    };
  }

  /* ================= DATA CONTOH ================= */
  function sumberContoh() {
    const KUNCI = 'kasir-mumtaz-contoh-v2';
    const E3 = ['Dada', 'Paha Atas', 'Paha Bawah'], E4 = ['Sayap', ...E3];
    const MENU = [
      ['Paket Hemat 1', 'Menu Paketan', '1 ayam + nasi', 10000, ['Sayap'], 'hemat1'],
      ['Paket Hemat 2', 'Menu Paketan', '1 ayam + nasi', 12000, E3, 'hemat2'],
      ['Paket Geprek 1', 'Menu Geprekan', 'Ayam + nasi + sambal', 11000, ['Sayap'], 'geprek'],
      ['Paket Geprek 2', 'Menu Geprekan', 'Ayam + nasi + sambal', 13000, E3, 'geprek'],
      ['Spicy 1', 'Special Sauce', 'Ayam + nasi + spicy sauce', 13000, ['Sayap'], 'spicy'],
      ['Spicy 2', 'Special Sauce', 'Ayam + nasi + spicy sauce', 15000, E3, 'spicy'],
      ['Chicken Gulai', 'Special Sauce', 'Ayam + nasi + gulai sauce', 15000, ['Sayap'], 'gulai'],
      ['Blackpepper', 'Special Sauce', 'Ayam + nasi + blackpepper', 15000, E4, 'blackpepper'],
      ['Paket Kebuli', 'Spesial Menu', 'Ayam + nasi kebuli + sambal + acar', 15000, E4, 'kebuli'],
      ['Ayam Original', 'Ala Carte', '', 9000, E3, ''], ['Ayam Original Sayap', 'Ala Carte', '', 7000, ['Sayap'], ''],
      ['Ayam Geprek', 'Ala Carte', '', 10000, E3, ''], ['Ayam Geprek Sayap', 'Ala Carte', '', 8000, ['Sayap'], ''], ['Nasi', 'Ala Carte', '', 3000, [], ''],
      ['Le Minerale', 'Minuman', '', 3500, [], ''], ['Nutrisari', 'Minuman', '', 3500, [], ''], ['Good Day', 'Minuman', '', 4000, [], ''],
      ['Tea Jus', 'Minuman', '', 2000, [], ''], ['Putih Dingin', 'Minuman', '', 1000, [], ''], ['Es Teh', 'Minuman', '', 3000, [], '']
    ].map((m, i) => ({ id: 'm' + (i + 1), nama: m[0], kategori: m[1], isi: m[2], harga: m[3], potongan: m[4], foto: m[5], tersedia: true, arsip: false, urutan: (i + 1) * 10 }));

    function benih() {
      let s = 20261; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
      const ri = (a, b) => a + Math.floor(r() * (b - a + 1)), pilih = a => a[Math.floor(r() * a.length)];
      const d = { menu: MENU, trx: [], kas: [], stok: [], laci: [], sesi: null, akun: [
        { id: 'u1', nama: 'Pemilik (contoh)', email: 'pemilik@contoh', peran: 'pemilik', aktif: true },
        { id: 'u2', nama: 'Kasir A (contoh)', email: 'kasir.a@contoh', peran: 'kasir', aktif: true },
        { id: 'u3', nama: 'Kasir B (contoh)', email: 'kasir.b@contoh', peran: 'kasir', aktif: true }] };
      const bobot = [0, 0, 1, 1, 1, 2, 2, 3, 3, 3, 3, 4, 5, 5, 6, 7, 8, 8, 8];
      const kini = tgl();
      for (let h = 13; h >= 0; h--) {
        const t = geser(kini, -h), n = h ? ri(24, 40) : 21, jam = [];
        for (let i = 0; i < n; i++) jam.push(pilih([8, 9, 10, 11, 11, 12, 12, 12, 13, 13, 14, 15, 16, 16]) * 60 + ri(0, 59));
        jam.sort((a, b) => a - b).forEach((mn, i) => {
          const item = {};
          for (let k = ri(1, 3); k--;) {
            const m = MENU[pilih(bobot)], p = pilih(m.potongan), key = m.id + p;
            (item[key] = item[key] || { menu_id: m.id, nama: m.nama, potongan: p, harga: m.harga, qty: 0 }).qty++;
          }
          const it = Object.values(item), sub = it.reduce((a, x) => a + x.harga * x.qty, 0);
          const metode = pilih(['Tunai', 'Tunai', 'Tunai', 'QRIS', 'QRIS', 'Transfer']);
          const bayar = metode === 'Tunai' ? Math.ceil(sub / 10000) * 10000 : sub, batal = i === 5 && h % 5 === 0;
          d.trx.push({ id: uid(), nomor: 'MC' + t.slice(2).replace(/-/g, '') + '-' + String(i + 1).padStart(3, '0'), tanggal: t,
            waktu: new Date(Date.parse(t + 'T00:00:00+07:00') + mn * 6e4).toISOString(), kasir_id: mn < 780 ? 'u2' : 'u3',
            tipe: pilih(['Makan di sini', 'Bawa pulang', 'Bawa pulang', 'Pesan antar']), metode, pelanggan: '', catatan: '',
            subtotal: sub, diskon: 0, total: sub, dibayar: bayar, kembalian: bayar - sub, batal, batal_oleh: batal ? 'u2' : null, batal_alasan: batal ? 'Salah pilih menu' : null, item: it });
        });
        const k = (jenis, kategori, keterangan, banyaknya, jumlah, mn, kasir_id) => d.kas.push({ id: uid(), jenis, kategori, keterangan, banyaknya, jumlah, metode: 'Tunai', tanggal: t,
          waktu: new Date(Date.parse(t + 'T00:00:00+07:00') + mn * 6e4).toISOString(), kasir_id, batal: false, batal_oleh: null, batal_alasan: null });
        k('belanja', 'Ayam', 'Ayam potong segar', '6 kg', ri(21, 24) * 10000, 445, 'u2');
        if (h % 2 === 0) k('belanja', 'Minyak goreng', '', '2 liter', 38000, 450, 'u2');
        if (h % 3 === 0) k('belanja', 'Cabai', 'Untuk sambal geprek', '0,5 kg', 27000, 455, 'u2');
        if (h % 4 === 1) k('pengeluaran', 'Gas LPG', 'Tabung 3 kg', '1 tabung', 22000, 600, 'u2');
        if (h === 0) { k('pengeluaran', 'Kemasan', 'Mangkuk kertas', '1 pak', 35000, 630, 'u2'); k('pemasukan', 'Pesanan katering', 'Uang muka nasi kotak', '', 100000, 840, 'u3'); }
        ['Sayap', ...E3].forEach((p, i) => d.stok.push({ tanggal: t, potongan: p, siap: [30, 20, 20, 20][i], rusak: i === 3 ? 1 : 0, oleh: 'u2' }));
        d.laci.push({ tanggal: t, modal: 200000, buka_oleh: 'u2', catatan: '' });
      }
      return d;
    }
    let db, memori;
    const baca = () => { try { return JSON.parse(localStorage.getItem(KUNCI)); } catch (e) { return memori; } };
    const tulis = () => { memori = db; try { localStorage.setItem(KUNCI, JSON.stringify(db)); } catch (e) { /* tetap jalan di memori */ } };
    db = baca(); if (!db) { db = benih(); tulis(); }
    const salin = x => JSON.parse(JSON.stringify(x));
    const aku = () => db.akun.find(a => a.id === db.sesi);
    const kini = () => new Date().toISOString();
    return {
      demo: true, pakaiKode: () => false,
      async aturKode(id, nama) { if (!id) db.akun.push({ id: uid(), nama, email: null, peran: 'kasir', aktif: true }); tulis(); },
      akunContoh: () => salin(db.akun.filter(a => a.aktif)),
      ulang() { const s = db.sesi; db = benih(); db.sesi = s; tulis(); },
      async user() { return aku() ? salin(aku()) : null; },
      async masuk(id) { db.sesi = id; tulis(); return this.user(); },
      async keluar() { db.sesi = null; tulis(); },
      async menu() { return salin(db.menu.filter(m => !m.arsip).sort((a, b) => a.urutan - b.urutan)); },
      async simpanMenu(m) { if (m.id) Object.assign(db.menu.find(x => x.id === m.id), m); else db.menu.push({ tersedia: true, arsip: false, ...m, id: uid() }); tulis(); },
      async jual(p) {
        const lama = db.trx.find(t => t.id === p.id); if (lama) return salin(lama);
        const t = tgl(), item = p.items.map(i => { const m = db.menu.find(x => x.id === i.menu_id); return { menu_id: m.id, nama: m.nama, potongan: i.potongan, harga: m.harga, qty: i.qty }; });
        const sub = item.reduce((a, x) => a + x.harga * x.qty, 0), total = sub - p.diskon, bayar = p.metode === 'Tunai' ? p.dibayar : total;
        if (bayar < total) throw new Error('Uang yang diterima kurang');
        const n = db.trx.filter(x => x.tanggal === t).length + 1;
        const x = { id: p.id, nomor: 'MC' + t.slice(2).replace(/-/g, '') + '-' + String(n).padStart(3, '0'), tanggal: t, waktu: kini(), kasir_id: db.sesi, tipe: p.tipe, metode: p.metode,
          pelanggan: p.pelanggan, telepon: p.telepon, catatan: p.catatan, subtotal: sub, diskon: p.diskon, total, dibayar: bayar, kembalian: bayar - total, batal: false, batal_oleh: null, batal_alasan: null, item };
        db.trx.push(x); tulis(); return salin(x);
      },
      async ambil(a, b) { const f = l => salin(l.filter(x => x.tanggal >= a && x.tanggal <= b)).sort((x, y) => x.waktu < y.waktu ? -1 : 1); return { trx: f(db.trx), kas: f(db.kas) }; },
      async catat(p) { db.kas.push({ keterangan: '', banyaknya: '', ...p, waktu: kini(), kasir_id: db.sesi, batal: false }); tulis(); },
      async batalkan(tabel, id, alasan) {
        const x = (tabel === 'kas' ? db.kas : db.trx).find(y => y.id === id);
        if (aku().peran !== 'pemilik' && x.kasir_id !== db.sesi) throw new Error('Hanya pemilik atau kasir yang mencatat yang bisa membatalkan');
        Object.assign(x, { batal: true, batal_oleh: db.sesi, batal_alasan: alasan }); tulis();
      },
      async stok(t) { return salin(db.stok.filter(s => s.tanggal === t)); },
      async aturStok(potongan, siap, rusak) {
        const t = tgl(); let s = db.stok.find(x => x.tanggal === t && x.potongan === potongan);
        if (!s) db.stok.push(s = { tanggal: t, potongan }); Object.assign(s, { siap, rusak, oleh: db.sesi }); tulis();
      },
      async laci(t) { return salin(db.laci.find(l => l.tanggal === t) || null); },
      async bukaLaci(modal) { const t = tgl(); let l = db.laci.find(x => x.tanggal === t); if (!l) db.laci.push(l = { tanggal: t, catatan: '' }); Object.assign(l, { modal, buka_oleh: db.sesi, buka_waktu: kini() }); tulis(); },
      async tutupLaci(fisik, catatan) {
        const t = tgl(), l = db.laci.find(x => x.tanggal === t);
        const j = db.trx.filter(x => x.tanggal === t && !x.batal && x.metode === 'Tunai').reduce((a, x) => a + x.total, 0);
        const k = db.kas.filter(x => x.tanggal === t && !x.batal && x.metode === 'Tunai').reduce((a, x) => a + (x.jenis === 'pemasukan' ? 1 : -1) * x.jumlah, 0);
        Object.assign(l, { fisik, catatan, seharusnya: l.modal + j + k, tutup_oleh: db.sesi, tutup_waktu: kini() }); tulis();
      },
      async akun() { return salin(db.akun); },
      async aturAkun(a) { Object.assign(db.akun.find(x => x.id === a.id), a); tulis(); },
      pantau: () => () => {}
    };
  }

  window.Data = C.SUPABASE_URL && C.SUPABASE_KEY ? sumberSupabase() : sumberContoh();
})();
