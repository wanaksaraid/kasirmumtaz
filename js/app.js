/* Kasir Mumtaz Chicken */
(function () {
  const C = window.KASIR_CONFIG, D = window.Data, { TZ, tgl, geser, uid } = window.Waktu;
  const $ = s => document.querySelector(s), app = $('#app'), dlg = $('#dlg'), pesan = $('#toast');
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rp = n => (n < 0 ? '−' : '') + 'Rp ' + Math.abs(Math.round(n)).toLocaleString('id-ID');
  const angka = n => Number(n).toLocaleString('id-ID');
  const ribu = n => n % 1000 ? angka(n) : n / 1000 + 'K';
  const isiAngka = v => parseInt(String(v).replace(/\D/g, ''), 10) || 0;
  const jam = w => new Date(w).toLocaleTimeString('id-ID', { timeZone: TZ, hour: '2-digit', minute: '2-digit' });
  const jamKe = w => +new Intl.DateTimeFormat('en-GB', { timeZone: TZ, hour: '2-digit', hour12: false }).format(new Date(w)) % 24;
  const hari = (t, o = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) => new Date(t + 'T12:00:00+07:00').toLocaleDateString('id-ID', { timeZone: TZ, ...o });
  const jumlah = (a, f) => a.reduce((s, x) => s + f(x), 0);
  const POTONGAN = ['Sayap', 'Dada', 'Paha Atas', 'Paha Bawah'];
  const FOTO = ['hemat1', 'hemat2', 'geprek1', 'geprek', 'spicy', 'gulai', 'gulai2', 'blackpepper', 'kebuli'];
  const KATEGORI = {
    belanja: ['Ayam', 'Beras', 'Tepung', 'Minyak goreng', 'Cabai', 'Bumbu', 'Sayur & lalapan', 'Teh & gula', 'Lainnya'],
    pengeluaran: ['Gas LPG', 'Kemasan', 'Gaji', 'Listrik & air', 'Sewa', 'Transport', 'Promosi', 'Lainnya'],
    pemasukan: ['Pesanan katering', 'Tambahan modal', 'Titip jual', 'Lainnya']
  };
  const NAMA_JENIS = { penjualan: 'Penjualan', pemasukan: 'Pemasukan', pengeluaran: 'Pengeluaran', belanja: 'Belanja' };

  const lokal = { get(k, d) { try { return JSON.parse(localStorage.getItem('kasir-' + k)) ?? d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('kasir-' + k, JSON.stringify(v)); } catch (e) { /* abaikan */ } } };

  const S = {
    user: null, hal: 'kasir', menu: [], akun: [], tanggal: tgl(),
    pesanan: lokal.get('pesanan', []), tipe: 'Bawa pulang', simpanan: lokal.get('simpanan', []),
    sisa: {}, saring: 'semua', orang: '', dari: geser(tgl(), -6), sampai: tgl(), bayar: null, trx: {}, lap: null, caraMasuk: lokal.get('cara-masuk', 'kode')
  };
  const pemilik = () => S.user && S.user.peran === 'pemilik';
  const nama = id => (S.akun.find(a => a.id === id) || {}).nama || 'Akun terhapus';

  const IKON = {
    kasir: '<path d="M4 9h16l-1.5 11h-13zM8 9V7a4 4 0 0 1 8 0v2"/>', hari: '<path d="M4 20V11M10 20V4M16 20v-7M21 20H3"/>',
    catatan: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6"/>', stok: '<path d="M14.5 4a5.5 5.5 0 0 1 2 10.200C13 16 11 14.500 8.500 17a2 2 0 1 1-3 2.500 2 2 0 1 1 1-3.500C9 13.500 8 12 9.500 7.500A5.500 5.500 0 0 1 14.500 4z"/>',
    laci: '<path d="M3 13h18v7H3zM5 13l2-9h10l2 9M10 16.500h4"/>', laporan: '<path d="M4 4v16h16M8 14l3-4 3 2 5-6"/>',
    menu: '<path d="M7 3v8M4 3v5a3 3 0 0 0 6 0V3M7 11v10M17 21v-7M17 14c-4-1-3-11 0-11z"/>', akun: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1-5 4-7 8-7s7 2 8 7"/>',
    lain: '<path d="M5 12h.01M12 12h.01M19 12h.01"/>'
  };
  const ikon = k => `<svg viewBox="0 0 24 24" aria-hidden="true">${IKON[k]}</svg>`;
  const HAL = [['kasir', 'Kasir'], ['hari', 'Hari ini'], ['catatan', 'Catatan'], ['stok', 'Stok ayam'], ['laci', 'Tutup kas'], ['laporan', 'Laporan', 1], ['menu', 'Menu', 1], ['akun', 'Akun kasir', 1]];
  const halamanku = () => HAL.filter(h => !h[2] || pemilik());

  const foto = f => /^data:image\//.test(f) ? esc(f) : FOTO.includes(f) ? `assets/menu/${f}.webp?v=9` : 'assets/logo-hijau.png';
  // Foto mengikuti potongan: geprek khusus sayap dan gulai tanpa sayap punya foto sendiri
  const fotoMenu = m => foto(m.foto === 'geprek' && m.potongan.join() === 'Sayap' ? 'geprek1' : m.foto === 'gulai' && m.potongan.length && !m.potongan.includes('Sayap') ? 'gulai2' : m.foto);
  const polos = f => f ? '' : ' class="polos"';
  const tag = (harga, nm) => `<span class="tag"><b>${ribu(harga)}</b><i>${esc(nm)}</i></span>`;
  const pilihan = (nm, opsi, kini, act) => `<div class="pilihan" role="group" aria-label="${nm}">${opsi.map(o => `<button type="button" data-act="${act}" data-v="${esc(o)}" aria-pressed="${o === kini}">${esc(o)}</button>`).join('')}</div>`;

  const MATA = '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>';
  const sandi = (label, attr) => `<label>${label}<span class="sandi"><input type="password" required ${attr}><button type="button" data-act="lihat-sandi" aria-label="Tampilkan ${label.toLowerCase()}" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true">${MATA}<path class="coret" d="M4 20 20 4"/></svg></button></span></label>`;

  function toast(t, gagal) {
    const e = pesan; e.textContent = t; e.className = 'tampil' + (gagal ? ' gagal' : '');
    clearTimeout(toast.t); toast.t = setTimeout(() => e.className = '', gagal ? 6000 : 2800);
    if (dlg.open) dlg.append(e); else document.body.append(e);
  }
  function buka(html, kelas = '') { document.body.append(pesan); dlg.className = kelas; dlg.innerHTML = html; if (!dlg.open) dlg.showModal(); }
  function tutup() { if (dlg.open) dlg.close(); }
  dlg.addEventListener('close', () => { if (dlg.open) return; document.body.append(pesan); dlg.innerHTML = ''; });
  dlg.addEventListener('click', e => { if (e.target === dlg) tutup(); });

  /* ============ MASUK ============ */
  function halMasuk(pesan = '') {
    app.className = 'masuk';
    app.innerHTML = `<section class="masuk-kiri"><img src="assets/logo-putih.png" alt="" width="389" height="419"><h1>Mumtaz<br>Chicken</h1><p>${esc(C.JARGON)}</p><img class="ayam" src="assets/ayam.webp" alt=""></section>
      <section class="masuk-kanan">${D.demo ? `<div class="form"><h2>Coba kasirnya</h2><p>Database belum disambungkan, jadi yang tampil data contoh. Pilih akun untuk masuk.</p>
        ${D.akunContoh().map(a => `<button class="akun-contoh" data-act="masuk-contoh" data-id="${a.id}"><b>${esc(a.nama)}</b><span>${a.peran === 'pemilik' ? 'Semua halaman, termasuk laporan dan menu' : 'Jualan, catatan, stok, dan tutup kas'}</span></button>`).join('')}</div>`
      : S.caraMasuk === 'email' ? `<form class="form" data-form="masuk"><h2>Masuk pemilik</h2><label>Email<input name="email" type="email" autocomplete="username" required></label>${sandi('Kata sandi', 'name="sandi" autocomplete="current-password"')}
        <p class="salah" role="alert">${esc(pesan)}</p><button class="utama">Masuk</button><button type="button" data-act="cara-masuk" data-v="kode">Masuk pakai kode kasir</button></form>`
      : `<form class="form" data-form="masuk-kode"><h2>Masuk kasir</h2>${sandi('Kode kasir', 'name="kode" class="besar kode" inputmode="numeric" maxlength="8" autocomplete="off"')}
        <p class="salah" role="alert">${esc(pesan)}</p><button class="utama">Masuk</button><button type="button" data-act="cara-masuk" data-v="email">Masuk sebagai pemilik</button></form>`}</section>`;
  }

  /* ============ KERANGKA ============ */
  function kerangka(isi) {
    app.className = 'dalam hal-' + S.hal;
    const h = halamanku(), utama = h.slice(0, 4);
    const tombol = ([k, n]) => `<button data-act="ke" data-v="${k}" ${S.hal === k ? 'aria-current="page"' : ''}>${ikon(k)}<span>${n}</span></button>`;
    app.innerHTML = `<nav class="rel" aria-label="Halaman"><img src="assets/logo-putih.png" alt="Mumtaz Chicken" width="389" height="419">${h.map(tombol).join('')}
        <div class="siapa"><b>${esc(S.user.nama)}</b><button data-act="keluar">Keluar</button></div></nav>
      <main>${D.demo ? `<div class="demo"><span>Mode coba dengan data contoh. Sambungkan Supabase untuk mulai mencatat penjualan asli.</span><button data-act="ulang-contoh">Ulangi data contoh</button></div>` : ''}${isi}</main>
      <nav class="bawah" aria-label="Halaman">${utama.map(tombol).join('')}<button data-act="lainnya" ${utama.some(x => x[0] === S.hal) ? '' : 'aria-current="page"'}>${ikon('lain')}<span>Lainnya</span></button></nav>`;
  }
  const kepala = (j, kanan = '') => `<header class="kepala"><h1>${j}</h1>${kanan}</header>`;

  /* ============ KASIR ============ */
  async function muatSisa() {
    const t = tgl(), [st, d] = await Promise.all([D.stok(t), D.ambil(t, t)]);
    S.sisa = hitungSisa(st, d.trx); S.hariIni = d;
  }
  function hitungSisa(st, trx) {
    const jual = {};
    trx.filter(t => !t.batal).forEach(t => t.item.forEach(i => { if (i.potongan) jual[i.potongan] = (jual[i.potongan] || 0) + i.qty; }));
    const o = {};
    st.forEach(s => o[s.potongan] = { ...s, jual: jual[s.potongan] || 0, sisa: s.siap - s.rusak - (jual[s.potongan] || 0) });
    Object.keys(jual).forEach(p => { if (!o[p]) o[p] = { potongan: p, siap: null, rusak: 0, jual: jual[p], sisa: null }; });
    return o;
  }
  const diPesanan = p => jumlah(S.pesanan.filter(i => i.potongan === p), i => i.qty);
  const totalPesanan = () => jumlah(S.pesanan, i => i.harga * i.qty);
  function halKasir() {
    const kat = [...new Set(S.menu.map(m => m.kategori))];
    kerangka(`<div class="jualan"><div class="papan">${kat.map(k => {
      const ms = S.menu.filter(m => m.kategori === k), spesial = /spesial/i.test(k);
      return `<section class="${spesial ? 'spesial' : ''}"><h2>${esc(k)}</h2><div class="daftar">${ms.map(m => `<button class="sajian" data-act="pilih" data-id="${m.id}" ${m.tersedia ? '' : 'disabled'}>
        <img src="${fotoMenu(m)}" alt="" loading="lazy"${polos(m.foto)}><span class="ket">${tag(m.harga, m.nama)}<strong>${esc(m.isi)}</strong><small>${m.tersedia ? esc(m.potongan.join('/')) : 'Habis'}</small></span><em class="hitung"></em></button>`).join('')}</div></section>`;
    }).join('') || '<p class="kosong">Belum ada menu. Pemilik bisa menambahkannya di halaman Menu.</p>'}</div>
      <aside class="nota" id="nota"></aside></div><button class="buka-nota" data-act="buka-nota"></button>`);
    gambarNota();
  }
  function gambarNota() {
    lokal.set('pesanan', S.pesanan);
    const n = $('#nota'); if (!n) return;
    const q = S.pesanan.length;
    n.innerHTML = `<div class="nota-atas"><h2>Pesanan</h2>${S.simpanan.length ? `<button data-act="lihat-simpanan">${S.simpanan.length} disimpan</button>` : ''}<button class="tutup-nota" data-act="tutup-nota">Tambah menu</button></div>
      ${pilihan('Jenis pesanan', ['Makan di sini', 'Bawa pulang', 'Pesan antar'], S.tipe, 'tipe')}
      <ul>${S.pesanan.map((i, k) => `<li><div><b>${esc(i.nama)}</b><small>${esc(i.potongan)}</small></div><div class="qty"><button data-act="kurang" data-i="${k}" aria-label="Kurangi ${esc(i.nama)}">−</button><input class="jml-qty" data-qty="${k}" inputmode="numeric" maxlength="3" autocomplete="off" value="${i.qty}" aria-label="Jumlah ${esc(i.nama)} ${esc(i.potongan)}"><button data-act="tambah" data-i="${k}" aria-label="Tambah ${esc(i.nama)}">+</button></div><span>${angka(i.harga * i.qty)}</span></li>`).join('') || '<li class="kosong">Ketuk menu untuk mulai pesanan.</li>'}</ul>
      <div class="nota-bawah"><p><span></span><b></b></p><button class="utama" data-act="bayar" ${q ? '' : 'disabled'}>Bayar</button>
      ${q ? '<div class="dua"><button data-act="simpan-pesanan">Simpan dulu</button><button data-act="kosongkan">Kosongkan</button></div>' : ''}</div>`;
    gambarTotal();
  }
  // Dipisah dari gambarNota supaya kolom jumlah tidak hilang saat sedang diketik
  function gambarTotal() {
    lokal.set('pesanan', S.pesanan);
    const q = jumlah(S.pesanan, i => i.qty), t = totalPesanan();
    $('.nota-bawah p span').textContent = q + ' item'; $('.nota-bawah p b').textContent = rp(t);
    const b = $('.buka-nota'); b.innerHTML = `<span>${q} item</span><b>${rp(t)}</b><i>Lihat pesanan</i>`; b.hidden = !q && !S.simpanan.length;
    if (!q && S.simpanan.length) b.innerHTML = `<i>${S.simpanan.length} pesanan disimpan</i>`;
    document.querySelectorAll('.sajian').forEach(e => { const c = jumlah(S.pesanan.filter(i => i.menu_id === e.dataset.id), i => i.qty); e.querySelector('.hitung').textContent = c || ''; });
  }
  function cekStok(potongan) {
    const s = S.sisa[potongan];
    if (s && s.sisa !== null && diPesanan(potongan) > s.sisa) toast(`Catatan stok ${potongan} tinggal ${Math.max(0, s.sisa)}. Cek dulu ayamnya.`, 1);
  }
  function masukkan(m, potongan, n = 1) {
    const a = S.pesanan.find(i => i.menu_id === m.id && i.potongan === potongan);
    if (a) a.qty = Math.min(500, a.qty + n); else S.pesanan.push({ menu_id: m.id, nama: m.nama, harga: m.harga, potongan, qty: n });
    gambarNota(); cekStok(potongan);
  }
  function pilihPotongan(m) {
    buka(`<h2>${esc(m.nama)}</h2><label>Jumlah<input id="p-qty" class="besar" inputmode="numeric" maxlength="3" autocomplete="off" value="1"></label><p>Pilih potongan ayam</p><div class="potongan">${m.potongan.map(p => {
      const s = S.sisa[p], sisa = s && s.sisa !== null ? s.sisa - diPesanan(p) : null;
      return `<button data-act="potong" data-id="${m.id}" data-v="${esc(p)}"><b>${esc(p)}</b>${sisa === null ? '' : `<small class="${sisa <= 3 ? 'tipis' : ''}">${sisa > 0 ? 'Sisa ' + sisa : 'Stok habis'}</small>`}</button>`;
    }).join('')}</div><button data-act="tutup">Batal</button>`, 'kecil');
    dlg.querySelector('.potongan button').focus();
  }
  function halBayar() {
    const t = totalPesanan();
    S.bayar = S.bayar || { id: uid(), metode: 'Tunai', diskon: 0, dibayar: 0, pelanggan: '', telepon: '', catatan: '' };
    const b = S.bayar, total = Math.max(0, t - b.diskon);
    const cepat = [...new Set([total, ...[20000, 50000, 100000].map(k => Math.ceil(total / k) * k)])].filter(x => x >= total && x > 0).slice(0, 4);
    buka(`<form data-form="bayar"><h2>Pembayaran</h2><div class="total"><span>Total</span><b id="b-total"></b></div>
      ${pilihan('Cara bayar', ['Tunai', 'QRIS', 'Transfer'], b.metode, 'metode')}
      ${b.metode === 'Tunai' ? `<label>Uang diterima<input name="dibayar" class="uang besar" inputmode="numeric" value="${b.dibayar ? angka(b.dibayar) : ''}" placeholder="0"></label>
        <div class="cepat">${cepat.map((c, i) => `<button type="button" data-act="cepat" data-v="${c}">${i ? angka(c) : 'Uang pas'}</button>`).join('')}</div><p class="kembali" id="b-kembali"></p>`
      : `<p class="ingat">Pastikan uang ${b.metode} sudah masuk sebelum menyelesaikan.</p>`}
      <div class="dua"><label>Nama pelanggan<input name="pelanggan" maxlength="80" autocomplete="off" value="${esc(b.pelanggan)}"></label><label>No. WhatsApp<input name="telepon" type="tel" inputmode="tel" maxlength="20" autocomplete="off" placeholder="Boleh kosong" value="${esc(b.telepon)}"></label></div>
      <details ${b.diskon || b.catatan ? 'open' : ''}><summary>Diskon dan catatan</summary><label>Diskon (Rp)<input name="diskon" class="uang" inputmode="numeric" value="${b.diskon ? angka(b.diskon) : ''}"></label>
        <label>Catatan pesanan<input name="catatan" maxlength="300" placeholder="Contoh: sambal dipisah" value="${esc(b.catatan)}"></label></details>
      <div class="aksi"><button type="button" data-act="tutup">Kembali</button><button class="utama" id="b-ok">Selesaikan</button></div></form>`);
    hitungBayar();
  }
  function hitungBayar() {
    const b = S.bayar, t = totalPesanan(), total = t - b.diskon, kurang = total - b.dibayar;
    $('#b-total').textContent = rp(Math.max(0, total));
    const k = $('#b-kembali');
    if (k) { k.innerHTML = b.diskon > t ? 'Diskon melebihi total pesanan' : !b.dibayar && total > 0 ? '&nbsp;' : kurang > 0 ? `Kurang <b>${rp(kurang)}</b>` : `Kembalian <b>${rp(-kurang)}</b>`; k.classList.toggle('kurang', kurang > 0); }
    $('#b-ok').disabled = b.diskon > t || (b.metode === 'Tunai' && kurang > 0);
  }
  function selesai(t) {
    S.trx[t.id] = t; pesan.className = '';
    buka(`<div class="beres"><p>Transaksi ${esc(t.nomor)} tersimpan</p>${t.metode === 'Tunai' ? `<span>Kembalian</span><b>${rp(t.kembalian)}</b>` : `<span>Dibayar ${t.metode}</span><b>${rp(t.total)}</b>`}</div>
      ${formWA(t)}<button class="lebar" data-act="cetak" data-id="${t.id}">Cetak struk</button><button class="utama" data-act="tutup">Pesanan baru</button>`, 'kecil');
  }

  /* ============ STRUK ============ */
  function cetak(t) {
    const br = (a, b) => `<div class="br"><span>${a}</span><span>${b}</span></div>`;
    $('#struk').innerHTML = `<img src="assets/logo-hijau.png" alt=""><h3>${esc(C.NAMA_USAHA)}</h3><p>${esc(C.ALAMAT)}<br>${esc(C.TELEPON)}</p><hr>
      ${br(esc(t.nomor), jam(t.waktu))}${br(hari(t.tanggal, { day: '2-digit', month: 'short', year: 'numeric' }), esc(t.tipe))}${br('Kasir', esc(nama(t.kasir_id)))}${t.pelanggan ? br('Pelanggan', esc(t.pelanggan)) : ''}${t.telepon ? br('No. HP', esc(t.telepon)) : ''}<hr>
      ${t.item.map(i => `<div>${esc(i.nama)}${i.potongan ? ' (' + esc(i.potongan) + ')' : ''}</div>${br(i.qty + ' x ' + angka(i.harga), angka(i.qty * i.harga))}`).join('')}<hr>
      ${t.diskon ? br('Subtotal', angka(t.subtotal)) + br('Diskon', '-' + angka(t.diskon)) : ''}<div class="tot">${br('TOTAL', rp(t.total))}</div>${br(t.metode, angka(t.dibayar))}${t.metode === 'Tunai' ? br('Kembali', angka(t.kembalian)) : ''}
      ${t.catatan ? `<hr><div>Catatan: ${esc(t.catatan)}</div>` : ''}${t.batal ? '<p><b>DIBATALKAN</b></p>' : ''}<hr><p class="jargon">${esc(C.JARGON)}</p><p>Follow Instagram kami untuk melihat update menu dan promo!<br><b>${esc(C.INSTAGRAM)}</b></p>`;
    const g = $('#struk img'); const p = () => window.print(); if (g.complete) p(); else g.onload = g.onerror = p;
  }
  // 0857..., 857..., +62857... semuanya menjadi 62857...
  function nomorWA(v) {
    const plus = /^\s*\+/.test(v || ''); let n = String(v || '').replace(/\D/g, '');
    if (!plus) n = n.startsWith('0') ? '62' + n.slice(1) : n.startsWith('8') ? '62' + n : n;
    return /^[1-9]\d{8,14}$/.test(n) ? n : '';
  }
  function teksWA(t) {
    const g = '--------------------------------', ig = C.INSTAGRAM.replace('@', '');
    return [`*[${C.NAMA_USAHA.toUpperCase()}]*`, '', '*RECEIPT*', `No. Resi : ${t.nomor}`, g,
      `Store : 🟢 ${C.STORE}`, ...(t.pelanggan ? [`Nama Pelanggan : ${t.pelanggan}`] : []), ...(t.telepon ? [`No Handphone : ${t.telepon}`] : []),
      `Tanggal : ${hari(t.tanggal, { day: 'numeric', month: 'long', year: 'numeric' })}, ${jam(t.waktu)}`, `Kasir : ${nama(t.kasir_id)}`, '',
      '*Detail*', g, ...t.item.map(i => `x${i.qty} ${i.nama}${i.potongan ? ' (' + i.potongan + ')' : ''} ${rp(i.qty * i.harga)}`), g,
      `Subtotal : ${rp(t.subtotal)}`, `Diskon : (${rp(t.diskon)})`, `*Total : ${rp(t.total)}*`, g,
      `Metode Pembayaran : ${t.metode}`, `Dibayar : ${rp(t.dibayar)}`, `Kembalian : ${rp(t.kembalian)}`, g,
      ...(t.catatan ? [`Catatan : ${t.catatan}`] : []), ...(t.batal ? ['*TRANSAKSI INI DIBATALKAN*'] : []), '',
      'Follow Instagram kami untuk melihat update menu dan promo!', `${C.INSTAGRAM}`, `https://instagram.com/${ig}`, '', `*${C.NAMA_USAHA}, ${C.JARGON}*`].join('\n');
  }
  const formWA = t => `<form data-form="wa" data-id="${t.id}"><label>Nomor WhatsApp pelanggan<input name="telepon" type="tel" inputmode="tel" maxlength="20" autocomplete="off" placeholder="Contoh: 0857 1234 5678" value="${esc(t.telepon)}"></label><button class="lebar">Kirim struk ke WhatsApp</button></form>`;

  /* ============ PERHITUNGAN ============ */
  function ringkas({ trx, kas }) {
    const v = trx.filter(t => !t.batal), k = kas.filter(x => !x.batal), j = n => jumlah(k.filter(x => x.jenis === n), x => x.jumlah);
    const r = { penjualan: jumlah(v, t => t.total), pemasukan: j('pemasukan'), pengeluaran: j('pengeluaran'), belanja: j('belanja'), transaksi: v.length, porsi: 0, ayam: 0, menu: {}, jam: {}, metode: {}, kasir: {} };
    r.sisa = r.penjualan + r.pemasukan - r.pengeluaran - r.belanja;
    const org = id => r.kasir[id] = r.kasir[id] || { id, transaksi: 0, porsi: 0, penjualan: 0, kas: 0 };
    v.forEach(t => {
      const q = jumlah(t.item, i => i.qty), o = org(t.kasir_id), h = jamKe(t.waktu);
      r.porsi += q; r.ayam += jumlah(t.item.filter(i => i.potongan), i => i.qty); o.transaksi++; o.porsi += q; o.penjualan += t.total;
      r.jam[h] = (r.jam[h] || 0) + q; r.metode[t.metode] = (r.metode[t.metode] || 0) + t.total;
      t.item.forEach(i => { const m = r.menu[i.nama] = r.menu[i.nama] || { nama: i.nama, id: i.menu_id, qty: 0, total: 0 }; m.qty += i.qty; m.total += i.qty * i.harga; });
    });
    k.forEach(x => org(x.kasir_id).kas++);
    r.menu = Object.values(r.menu).sort((a, b) => b.qty - a.qty || b.total - a.total); r.kasir = Object.values(r.kasir).sort((a, b) => b.penjualan - a.penjualan);
    return r;
  }
  const hitungan = r => `<dl class="hitungan"><div><dt>Penjualan</dt><dd>${rp(r.penjualan)}</dd></div><div class="plus"><dt>Pemasukan lain</dt><dd>${rp(r.pemasukan)}</dd></div><div class="min"><dt>Pengeluaran</dt><dd>${rp(r.pengeluaran)}</dd></div><div class="min"><dt>Belanja</dt><dd>${rp(r.belanja)}</dd></div><div class="sama"><dt>Sisa uang</dt><dd>${rp(r.sisa)}</dd></div></dl>`;
  const terlaris = r => { const mx = r.menu[0] ? r.menu[0].qty : 1; return r.menu.length ? `<ol class="laris">${r.menu.map(m => { const a = S.menu.find(x => x.id === m.id); return `<li><img src="${a ? fotoMenu(a) : foto('')}" alt=""><div><b>${esc(m.nama)}</b><span class="batang"><i style="width:${m.qty / mx * 100}%"></i></span></div><strong>${m.qty}x</strong><small>${rp(m.total)}</small></li>`; }).join('')}</ol>` : '<p class="kosong">Belum ada penjualan.</p>'; };
  const tabelKasir = r => r.kasir.length ? `<div class="geser"><table><thead><tr><th>Kasir</th><th class="n">Transaksi</th><th class="n">Item</th><th class="n">Penjualan</th><th class="n">Catatan kas</th></tr></thead><tbody>${r.kasir.map(k => `<tr><td>${esc(nama(k.id))}</td><td class="n">${k.transaksi}</td><td class="n">${k.porsi}</td><td class="n">${rp(k.penjualan)}</td><td class="n">${k.kas}</td></tr>`).join('')}</tbody></table></div>` : '<p class="kosong">Belum ada yang mencatat.</p>';
  const pilihTanggal = () => pemilik() ? `<div class="tgl"><button data-act="hari-geser" data-v="-1" aria-label="Hari sebelumnya">‹</button><input type="date" data-ubah="tanggal" value="${S.tanggal}" max="${tgl()}" aria-label="Tanggal"><button data-act="hari-geser" data-v="1" aria-label="Hari berikutnya" ${S.tanggal >= tgl() ? 'disabled' : ''}>›</button></div>` : `<p class="tgl-teks">${hari(S.tanggal)}</p>`;

  async function halHari() {
    const [d, st] = await Promise.all([D.ambil(S.tanggal, S.tanggal), D.stok(S.tanggal)]);
    return () => {
      const r = ringkas(d), sisa = hitungSisa(st, d.trx), hs = Object.keys(r.jam).map(Number), a = Math.min(8, ...hs), z = Math.max(16, ...hs), mx = Math.max(1, ...Object.values(r.jam));
      const js = []; for (let i = a; i <= z; i++) js.push(i);
      kerangka(kepala(S.tanggal === tgl() ? 'Hari ini' : hari(S.tanggal, { weekday: 'long', day: 'numeric', month: 'long' }), pilihTanggal()) +
        `<p class="inti"><b>${r.porsi}</b> item terjual (${angka(r.ayam)} potong ayam) dari ${r.transaksi} transaksi${r.transaksi ? `, rata-rata ${rp(r.penjualan / r.transaksi)} per transaksi` : ''}.</p>${hitungan(r)}
        <div class="kolom"><section><h2>Menu terlaris</h2>${terlaris(r)}</section>
        <div><section><h2>Item terjual per jam</h2><div class="jam" role="img" aria-label="${esc(js.map(i => `jam ${i}: ${r.jam[i] || 0} item`).join(', '))}">${js.map(i => `<div><b>${r.jam[i] || ''}</b><i style="height:${(r.jam[i] || 0) / mx * 120}px"></i><span>${String(i).padStart(2, '0')}</span></div>`).join('')}</div></section>
        <section><h2>Cara bayar</h2><ul class="cara">${['Tunai', 'QRIS', 'Transfer'].map(m => `<li><span>${m}</span><b>${rp(r.metode[m] || 0)}</b></li>`).join('')}</ul></section>
        <section><h2>Sisa ayam</h2>${Object.keys(sisa).length ? `<ul class="cara">${Object.values(sisa).map(s => `<li><span>${esc(s.potongan)}</span><b>${s.sisa === null ? 'Stok belum diisi' : s.sisa + ' potong'}</b></li>`).join('')}</ul>` : '<p class="kosong">Stok hari ini belum diisi. Isi di halaman Stok ayam.</p>'}</section></div></div>
        <section><h2>Siapa yang mencatat</h2>${tabelKasir(r)}</section>`);
    };
  }

  /* ============ CATATAN ============ */
  async function halCatatan() {
    const d = await D.ambil(S.tanggal, S.tanggal);
    return () => {
      const r = ringkas(d); d.trx.forEach(t => S.trx[t.id] = t);
      const semua = [...d.trx.map(t => ({ ...t, jenis: 'penjualan', nilai: t.total, judul: t.item.map(i => `${i.qty} ${i.nama}${i.potongan ? ' ' + i.potongan.toLowerCase() : ''}`).join(', '), ket: [t.nomor, t.metode, t.tipe, t.pelanggan, t.diskon ? 'diskon ' + rp(t.diskon) : '', t.catatan].filter(Boolean).join(', ') })),
        ...d.kas.map(k => ({ ...k, nilai: k.jumlah, judul: k.kategori + (k.banyaknya ? ', ' + k.banyaknya : ''), ket: [k.keterangan, k.metode].filter(Boolean).join(', ') }))].sort((a, b) => a.waktu < b.waktu ? 1 : -1);
      const orang = [...new Set(semua.map(x => x.kasir_id))];
      const x = semua.filter(e => (S.saring === 'semua' || e.jenis === S.saring) && (!S.orang || e.kasir_id === S.orang));
      kerangka(kepala('Catatan', pilihTanggal()) + hitungan(r) +
        `<div class="catat"><button data-act="catat" data-v="belanja">Catat belanja</button><button data-act="catat" data-v="pengeluaran">Catat pengeluaran</button><button data-act="catat" data-v="pemasukan">Catat pemasukan</button></div>
        <div class="saring">${pilihan('Jenis catatan', ['semua', ...Object.keys(NAMA_JENIS)], S.saring, 'saring')}<label>Dicatat oleh <select data-ubah="orang"><option value="">Semua orang</option>${orang.map(o => `<option value="${o}" ${o === S.orang ? 'selected' : ''}>${esc(nama(o))}</option>`).join('')}</select></label></div>
        <ul class="buku">${x.map(e => `<li class="${e.jenis}${e.batal ? ' batal' : ''}"><time>${jam(e.waktu)}</time><div><b>${esc(e.judul)}</b><small>${NAMA_JENIS[e.jenis]}${e.ket ? ', ' + esc(e.ket) : ''}</small><small>Oleh ${esc(nama(e.kasir_id))}${e.batal ? `. Dibatalkan ${esc(nama(e.batal_oleh))}: ${esc(e.batal_alasan)}` : ''}</small></div>
          <strong>${e.jenis === 'penjualan' || e.jenis === 'pemasukan' ? '+' : '−'}${angka(e.nilai)}</strong><span class="opsi">${e.jenis === 'penjualan' ? `<button data-act="cetak" data-id="${e.id}">Struk</button><button data-act="wa" data-id="${e.id}">WhatsApp</button>` : ''}${!e.batal && (pemilik() || e.kasir_id === S.user.id) ? `<button data-act="batal" data-id="${e.id}" data-v="${e.jenis === 'penjualan' ? 'transaksi' : 'kas'}">Batalkan</button>` : ''}</span></li>`).join('') || '<li class="kosong">Tidak ada catatan untuk pilihan ini.</li>'}</ul>`);
    };
  }
  function formKas(jenis) {
    buka(`<form data-form="kas" data-id="${uid()}" data-jenis="${jenis}"><h2>Catat ${jenis}</h2>
      <label>${jenis === 'belanja' ? 'Barang' : 'Untuk apa'}<select name="kategori">${KATEGORI[jenis].map(k => `<option>${esc(k)}</option>`).join('')}</select></label>
      ${jenis === 'belanja' ? '<label>Banyaknya<input name="banyaknya" maxlength="40" placeholder="Contoh: 5 kg"></label>' : ''}
      <label>Jumlah uang (Rp)<input name="jumlah" class="uang besar" inputmode="numeric" required></label><label>Keterangan<input name="keterangan" maxlength="200" placeholder="${jenis === 'belanja' ? 'Contoh: beli di pasar' : 'Boleh dikosongkan'}"></label>
      <label>Uangnya dari<select name="metode">${jenis === 'pemasukan' ? '<option value="Tunai">Tunai, masuk laci</option><option value="Non-tunai">Transfer atau QRIS</option>' : '<option value="Tunai">Uang tunai di laci</option><option value="Non-tunai">Transfer atau uang di luar laci</option>'}</select></label>
      ${pemilik() ? `<label>Tanggal<input type="date" name="tanggal" value="${S.tanggal}" max="${tgl()}" required></label>` : ''}
      <div class="aksi"><button type="button" data-act="tutup">Batal</button><button class="utama">Simpan ${jenis}</button></div></form>`);
    if (jenis === 'pemasukan') dlg.querySelector('[name=metode]').parentNode.firstChild.textContent = 'Uangnya masuk ke';
  }

  /* ============ STOK ============ */
  async function halStok() {
    const t = tgl(), [st, d] = await Promise.all([D.stok(t), D.ambil(t, t)]);
    return () => {
      const s = hitungSisa(st, d.trx); S.sisa = s;
      const ps = [...new Set([...POTONGAN, ...S.menu.flatMap(m => m.potongan)])];
      kerangka(kepala('Stok ayam', `<p class="tgl-teks">${hari(t)}</p>`) + `<p class="inti">Isi jumlah ayam yang disiapkan pagi ini. Sisa berkurang sendiri setiap ada penjualan.</p>
        <form data-form="stok" class="stok">${ps.map(p => { const x = s[p] || { siap: null, rusak: 0, jual: 0, sisa: null }; return `<fieldset data-p="${esc(p)}"><legend>${esc(p)}</legend><p class="${x.sisa !== null && x.sisa <= 3 ? 'tipis' : ''}"><b>${x.sisa === null ? '–' : x.sisa}</b> sisa</p>
          <label>Disiapkan<input name="siap" type="number" min="0" inputmode="numeric" value="${x.siap ?? ''}"></label><label>Rusak atau dimakan sendiri<input name="rusak" type="number" min="0" inputmode="numeric" value="${x.rusak || ''}"></label><small>${x.jual} terjual${x.oleh ? ', diisi ' + esc(nama(x.oleh)) : ''}</small></fieldset>`; }).join('')}<button class="utama">Simpan stok</button></form>`);
    };
  }

  /* ============ TUTUP KAS ============ */
  async function halLaci() {
    const [l, d] = await Promise.all([D.laci(S.tanggal), D.ambil(S.tanggal, S.tanggal)]);
    return () => {
      const tunai = jumlah(d.trx.filter(t => !t.batal && t.metode === 'Tunai'), t => t.total), k = j => jumlah(d.kas.filter(x => !x.batal && x.metode === 'Tunai' && x.jenis === j), x => x.jumlah);
      const kini = S.tanggal === tgl(), harus = (l ? l.modal : 0) + tunai + k('pemasukan') - k('pengeluaran') - k('belanja');
      const br = (a, b, c = '') => `<li class="${c}"><span>${a}</span><b>${b}</b></li>`; S.harus = harus;
      const sudah = l && l.tutup_waktu, selisih = sudah ? l.fisik - l.seharusnya : 0;
      kerangka(kepala('Tutup kas', pilihTanggal()) + `<p class="inti">Cocokkan uang tunai di laci dengan catatan sebelum pulang.</p><div class="kolom"><section>
        ${!l ? (kini ? `<form data-form="modal" class="form"><h2>Modal awal</h2><label>Uang kembalian di laci saat buka (Rp)<input name="modal" class="uang besar" inputmode="numeric" required></label><button class="utama">Buka kas</button></form>` : '<p class="kosong">Kas tidak dibuka pada tanggal ini.</p>')
        : `<h2>Uang tunai yang seharusnya ada</h2><ul class="cara">${br('Modal awal', rp(l.modal))}${br('Penjualan tunai', '+ ' + rp(tunai))}${br('Pemasukan tunai', '+ ' + rp(k('pemasukan')))}${br('Pengeluaran tunai', '− ' + rp(k('pengeluaran')))}${br('Belanja tunai', '− ' + rp(k('belanja')))}${br('Seharusnya di laci', rp(harus), 'jml')}</ul><p class="kecil-teks">Dibuka oleh ${esc(nama(l.buka_oleh))}. QRIS dan transfer tidak dihitung di sini.</p>`}</section>
        <section>${sudah ? `<h2>Hasil hitung</h2><ul class="cara">${br('Uang dihitung', rp(l.fisik))}${br('Seharusnya saat ditutup', rp(l.seharusnya))}${br(selisih === 0 ? 'Pas' : selisih > 0 ? 'Lebih' : 'Kurang', rp(Math.abs(selisih)), 'jml ' + (selisih < 0 ? 'minus' : ''))}</ul><p class="kecil-teks">Ditutup oleh ${esc(nama(l.tutup_oleh))} pukul ${jam(l.tutup_waktu)}.${l.catatan ? ' Catatan: ' + esc(l.catatan) : ''}</p>${l.seharusnya !== harus ? '<p class="ingat">Ada catatan baru setelah kas ditutup. Hitung ulang kalau perlu.</p>' : ''}` : ''}
        ${l && kini && (!sudah || pemilik()) ? `<form data-form="tutup-kas" class="form"><h2>${sudah ? 'Hitung ulang' : 'Hitung uang di laci'}</h2><label>Jumlah uang tunai sekarang (Rp)<input name="fisik" class="uang besar" inputmode="numeric" required></label><p class="kembali" id="selisih">&nbsp;</p><label>Catatan<input name="catatan" maxlength="300" placeholder="Boleh dikosongkan"></label><button class="utama">Tutup kas hari ini</button></form>` : ''}</section></div>`);
    };
  }

  /* ============ LAPORAN ============ */
  async function halLaporan() {
    const d = await D.ambil(S.dari, S.sampai);
    return () => {
      const r = ringkas(d), hs = [];
      for (let t = S.dari; t <= S.sampai && hs.length < 400; t = geser(t, 1)) hs.push({ t, ...ringkas({ trx: d.trx.filter(x => x.tanggal === t), kas: d.kas.filter(x => x.tanggal === t) }) });
      S.lap = { d, hs }; const mx = Math.max(1, ...hs.map(h => h.penjualan)), buka = hs.filter(h => h.transaksi).length;
      const pre = [['7 hari', geser(tgl(), -6)], ['30 hari', geser(tgl(), -29)], ['Bulan ini', tgl().slice(0, 8) + '01']];
      kerangka(kepala('Laporan', `<div class="unduh"><button data-act="csv" data-v="harian">Unduh harian</button><button data-act="csv" data-v="rinci">Unduh rincian</button></div>`) +
        `<div class="saring"><div class="pilihan">${pre.map(p => `<button data-act="rentang" data-v="${p[1]}" aria-pressed="${S.dari === p[1] && S.sampai === tgl()}">${p[0]}</button>`).join('')}</div><label>Dari <input type="date" data-ubah="dari" value="${S.dari}" max="${S.sampai}"></label><label>Sampai <input type="date" data-ubah="sampai" value="${S.sampai}" min="${S.dari}" max="${tgl()}"></label></div>
        <p class="inti"><b>${angka(r.porsi)}</b> item terjual (${angka(r.ayam)} potong ayam) dari ${angka(r.transaksi)} transaksi${buka ? `, rata-rata ${rp(r.penjualan / buka)} per hari buka` : ''}.</p>${hitungan(r)}
        <section><h2>Pendapatan harian</h2><div class="geser"><div class="jam harian" role="img" aria-label="Grafik penjualan per hari, angkanya ada di tabel di bawah">${hs.map(h => `<div title="${hari(h.t)}: ${rp(h.penjualan)}"><b>${hs.length <= 14 && h.penjualan ? Math.round(h.penjualan / 1000) + 'K' : ''}</b><i style="height:${h.penjualan / mx * 150}px"></i><span>${hs.length <= 31 ? +h.t.slice(8) : ''}</span></div>`).join('')}</div></div>
        <div class="geser"><table><thead><tr><th>Tanggal</th><th class="n">Item</th><th class="n">Penjualan</th><th class="n">Pemasukan</th><th class="n">Pengeluaran</th><th class="n">Belanja</th><th class="n">Sisa</th></tr></thead><tbody>${[...hs].reverse().map(h => `<tr><td><button class="tautan" data-act="lihat-hari" data-v="${h.t}">${hari(h.t, { weekday: 'short', day: 'numeric', month: 'short' })}</button></td><td class="n">${h.porsi}</td><td class="n">${angka(h.penjualan)}</td><td class="n">${angka(h.pemasukan)}</td><td class="n">${angka(h.pengeluaran)}</td><td class="n">${angka(h.belanja)}</td><td class="n ${h.sisa < 0 ? 'minus' : ''}"><b>${h.sisa < 0 ? '−' : ''}${angka(Math.abs(h.sisa))}</b></td></tr>`).join('')}</tbody></table></div></section>
        <div class="kolom"><section><h2>Menu terlaris</h2>${terlaris(r)}</section><section><h2>Per kasir</h2>${tabelKasir(r)}</section></div>`);
    };
  }
  function csv(jenis) {
    const { d, hs } = S.lap;
    const sel = v => { let s = String(v ?? ''); if (typeof v !== 'number' && /^[=+\-@\t]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
    const b = jenis === 'harian' ? [['Tanggal', 'Transaksi', 'Item', 'Potong ayam', 'Penjualan', 'Pemasukan', 'Pengeluaran', 'Belanja', 'Sisa'], ...hs.map(h => [h.t, h.transaksi, h.porsi, h.ayam, h.penjualan, h.pemasukan, h.pengeluaran, h.belanja, h.sisa])]
      : [['Tanggal', 'Jam', 'Jenis', 'Nomor', 'Nama', 'Potongan/Banyaknya', 'Qty', 'Harga', 'Diskon', 'Jumlah', 'Cara bayar', 'Keterangan', 'Dicatat oleh', 'Status', 'Pelanggan', 'No. WhatsApp'],
        ...d.trx.flatMap(t => [...t.item.map(i => [t.tanggal, jam(t.waktu), 'Penjualan', t.nomor, i.nama, i.potongan, i.qty, i.harga, 0, i.qty * i.harga, t.metode, t.catatan, nama(t.kasir_id), t.batal ? 'Batal' : 'Sah', t.pelanggan, t.telepon || '']), ...(t.diskon ? [[t.tanggal, jam(t.waktu), 'Penjualan', t.nomor, 'Diskon', '', '', '', t.diskon, -t.diskon, t.metode, '', nama(t.kasir_id), t.batal ? 'Batal' : 'Sah']] : [])]),
        ...d.kas.map(k => [k.tanggal, jam(k.waktu), NAMA_JENIS[k.jenis], '', k.kategori, k.banyaknya, '', '', '', k.jenis === 'pemasukan' ? k.jumlah : -k.jumlah, k.metode, k.keterangan, nama(k.kasir_id), k.batal ? 'Batal' : 'Sah'])];
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + b.map(x => x.map(sel).join(';')).join('\r\n')], { type: 'text/csv;charset=utf-8' }));
    a.download = `mumtaz-${jenis}-${S.dari}-sampai-${S.sampai}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }

  /* ============ MENU & AKUN ============ */
  async function halMenu() {
    S.menu = await D.menu();
    return () => kerangka(kepala('Menu', '<button class="utama" data-act="ubah-menu">Tambah menu</button>') + `<ul class="atur">${S.menu.map(m => `<li class="${m.tersedia ? '' : 'habis'}"><img src="${fotoMenu(m)}" alt=""${polos(m.foto)}><div><b>${esc(m.nama)}</b><small>${esc([m.kategori, m.isi].filter(Boolean).join(', '))}</small><small>${esc(m.potongan.join(', '))}</small></div><strong>${rp(m.harga)}</strong><span class="opsi"><button data-act="tersedia" data-id="${m.id}">${m.tersedia ? 'Tandai habis' : 'Tersedia lagi'}</button><button data-act="ubah-menu" data-id="${m.id}">Ubah</button></span></li>`).join('')}</ul>`);
  }
  function formMenu(m = {}) {
    const f = m.foto || '';
    buka(`<form data-form="menu" data-id="${m.id || ''}"><h2>${m.id ? 'Ubah menu' : 'Tambah menu'}</h2><label>Nama<input name="nama" required maxlength="60" value="${esc(m.nama)}"></label><label>Harga (Rp)<input name="harga" class="uang" inputmode="numeric" required value="${m.harga ? angka(m.harga) : ''}"></label>
      <label>Kelompok<input name="kategori" list="kat" required maxlength="40" value="${esc(m.kategori)}"></label><datalist id="kat">${[...new Set(S.menu.map(x => x.kategori)), 'Minuman'].map(k => `<option value="${esc(k)}">`).join('')}</datalist><label>Isi paket<input name="isi" maxlength="100" value="${esc(m.isi)}"></label>
      <fieldset class="cek"><legend>Potongan ayam. Kosongkan untuk nasi dan minuman.</legend>${POTONGAN.map(p => `<label><input type="checkbox" name="potongan" value="${p}" ${(m.potongan || []).includes(p) ? 'checked' : ''}>${p}</label>`).join('')}</fieldset>
      <fieldset class="fotos"><legend>Foto</legend><label><input type="radio" name="foto" value="" ${f ? '' : 'checked'}><span>Tanpa foto</span></label>${/^data:/.test(f) ? `<label><input type="radio" name="foto" value="${esc(f)}" checked><img src="${esc(f)}" alt="Foto sekarang"></label>` : ''}${FOTO.map(x => `<label><input type="radio" name="foto" value="${x}" ${x === f ? 'checked' : ''}><img src="${foto(x)}" alt="${x}"></label>`).join('')}</fieldset><label>Atau unggah foto sendiri<input type="file" name="berkas" accept="image/*"></label>
      <div class="aksi">${m.id ? '<button type="button" class="bahaya" data-act="arsip-menu" data-id="' + m.id + '">Hapus</button>' : ''}<button type="button" data-act="tutup">Batal</button><button class="utama">Simpan menu</button></div></form>`);
  }
  async function kecilkan(file) {
    const u = URL.createObjectURL(file), g = new Image(); g.src = u;
    try { await g.decode(); } catch (e) { throw new Error('Foto tidak bisa dibaca. Pakai JPG atau PNG.'); }
    const k = Math.min(1, 360 / Math.max(g.width, g.height)), c = document.createElement('canvas'); c.width = g.width * k; c.height = g.height * k;
    c.getContext('2d').drawImage(g, 0, 0, c.width, c.height); URL.revokeObjectURL(u); return c.toDataURL('image/webp', .82);
  }
  const kodeAcak = () => { let k; do { k = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1e6).padStart(6, '0'); } while (/^(.)\1+$/.test(k) || '01234567890'.includes(k) || '09876543210'.includes(k)); return k; };
  function formKode(a) {
    buka(`<form data-form="kode" data-id="${a ? a.id : ''}"><h2>${a ? 'Ganti kode ' + esc(a.nama) : 'Tambah kasir'}</h2>${a ? '<p>Kode lama langsung tidak berlaku, dan kasirnya harus masuk lagi.</p>' : '<label>Nama kasir<input name="nama" required maxlength="60"></label>'}
      <label>Kode masuk, 6 sampai 8 angka<input name="kode" class="besar kode" inputmode="numeric" pattern="[0-9]{6,8}" title="6 sampai 8 angka" maxlength="8" autocomplete="off" required value="${kodeAcak()}"></label><button type="button" data-act="acak-kode">Acak kode lain</button>
      <div class="aksi"><button type="button" data-act="tutup">Batal</button><button class="utama">${a ? 'Ganti kode' : 'Tambah kasir'}</button></div></form>`, 'kecil');
  }
  async function halAkun() {
    S.akun = await D.akun();
    return () => kerangka(kepala('Akun kasir', '<button class="utama" data-act="tambah-kasir">Tambah kasir</button>') + `<p class="inti">Setiap catatan menyimpan nama akun yang memasukkannya, jadi beri tiap kasir kode sendiri. Kasir masuk cukup dengan kodenya, tanpa email.</p>
      <ul class="atur akun">${S.akun.map(a => `<li><form data-form="akun" data-id="${a.id}"><label>Nama<input name="nama" required maxlength="60" value="${esc(a.nama)}"></label><label>Peran<select name="peran" ${a.id === S.user.id || !a.email ? 'disabled' : ''}><option value="kasir">Kasir</option><option value="pemilik" ${a.peran === 'pemilik' ? 'selected' : ''}>Pemilik</option></select></label><label class="saklar"><input type="checkbox" name="aktif" ${a.aktif ? 'checked' : ''} ${a.id === S.user.id ? 'disabled' : ''}>Boleh masuk</label><button>Simpan</button><small>${a.email ? 'Masuk pakai email ' + esc(a.email) : 'Masuk pakai kode'}</small>${a.peran === 'kasir' ? `<button type="button" data-act="ganti-kode" data-id="${a.id}">${a.email ? 'Beri kode' : 'Ganti kode'}</button>` : ''}</form></li>`).join('')}</ul>`);
  }

  /* ============ NAVIGASI ============ */
  const PEMUAT = { hari: halHari, catatan: halCatatan, stok: halStok, laci: halLaci, laporan: halLaporan, menu: halMenu, akun: halAkun };
  let giliran = 0;
  async function tampil(diam) {
    const g = ++giliran;
    if (!halamanku().some(h => h[0] === S.hal)) S.hal = 'kasir';
    if (!pemilik()) S.tanggal = tgl();
    try {
      if (D.pakaiKode()) { if (!await D.user()) { S.user = null; if (lepas) lepas(); lepas = null; tutup(); return halMasuk('Waktu masuk sudah habis. Masukkan kode lagi.'); } if (g !== giliran) return; }
      if (S.hal === 'kasir') { halKasir(); await muatSisa(); return; }
      if (!diam) app.classList.add('memuat');
      const gambar = await PEMUAT[S.hal]();
      if (g === giliran) { const y = scrollY; gambar(); scrollTo(0, diam ? y : 0); }
    } catch (e) { app.classList.remove('memuat'); toast(e.message, 1); }
  }
  let lepas;
  async function mulai() {
    try { S.user = await D.user(); } catch (e) { return halMasuk(e.message); }
    if (!S.user) return halMasuk();
    if (!S.user.aktif) { await D.keluar(); S.user = null; return halMasuk('Akun ini belum diaktifkan. Minta pemilik mengaktifkannya di halaman Akun kasir.'); }
    try { [S.menu, S.akun] = await Promise.all([D.menu(), D.akun()]); } catch (e) { return halMasuk(e.message); }
    // harga di pesanan yang tertinggal disesuaikan dengan menu terbaru
    S.pesanan = S.pesanan.filter(i => S.menu.some(m => m.id === i.menu_id)).map(i => { const m = S.menu.find(x => x.id === i.menu_id); return { ...i, harga: m.harga, nama: m.nama }; });
    if (lepas) lepas(); let tunda;
    lepas = D.pantau(tabel => { clearTimeout(tunda); tunda = setTimeout(async () => {
      if (tabel === 'menu') S.menu = await D.menu().catch(() => S.menu);
      const sibuk = dlg.open || /INPUT|SELECT/.test(document.activeElement.tagName);
      if (S.hal === 'kasir') { if (tabel === 'menu' && !sibuk) halKasir(); else muatSisa().catch(() => {}); }
      else if (!sibuk && ['hari', 'catatan', 'laporan'].includes(S.hal)) tampil(true);
    }, 600); });
    tampil();
  }

  /* ============ AKSI ============ */
  const A = {
    'lihat-sandi'(e) { const i = e.parentNode.querySelector('input'), buka = i.type === 'password'; i.type = buka ? 'text' : 'password'; e.setAttribute('aria-pressed', buka); i.focus(); },
    'cara-masuk'(e) { S.caraMasuk = e.dataset.v; lokal.set('cara-masuk', S.caraMasuk); halMasuk(); app.querySelector('input').focus(); },
    'tambah-kasir'() { formKode(); }, 'ganti-kode'(e) { formKode(S.akun.find(a => a.id === e.dataset.id)); },
    'acak-kode'(e) { e.form.kode.value = kodeAcak(); },
    async 'masuk-contoh'(e) { await D.masuk(e.dataset.id); S.hal = 'kasir'; await mulai(); },
    async keluar() { tutup(); await D.keluar().catch(() => {}); if (lepas) lepas(); lepas = null; S.user = null; S.hal = 'kasir'; S.trx = {}; S.orang = ''; halMasuk(); },
    'ulang-contoh'() { D.ulang(); toast('Data contoh dikembalikan'); mulai(); },
    ke(e) { tutup(); S.hal = e.dataset.v; if (S.hal === 'hari' || S.hal === 'catatan' || S.hal === 'laci') S.tanggal = tgl(); tampil(); },
    lainnya() { buka(`<h2>${esc(S.user.nama)}</h2><div class="lain">${halamanku().slice(4).map(([k, n]) => `<button data-act="ke" data-v="${k}">${ikon(k)}${n}</button>`).join('')}</div><div class="dua"><button data-act="keluar">Keluar</button><button data-act="tutup">Tutup</button></div>`, 'kecil'); },
    tutup, tipe(e) { S.tipe = e.dataset.v; gambarNota(); },
    pilih(e) { const m = S.menu.find(x => x.id === e.dataset.id); if (m.potongan.length > 1) pilihPotongan(m); else masukkan(m, m.potongan[0] || ''); },
    potong(e) { const n = isiAngka($('#p-qty').value); if (n < 1 || n > 500) return toast('Isi jumlah antara 1 sampai 500.', 1); tutup(); masukkan(S.menu.find(x => x.id === e.dataset.id), e.dataset.v, n); },
    tambah(e) { const i = S.pesanan[e.dataset.i]; i.qty = Math.min(500, i.qty + 1); gambarNota(); },
    kurang(e) { const i = +e.dataset.i; if (--S.pesanan[i].qty < 1) S.pesanan.splice(i, 1); gambarNota(); if (!S.pesanan.length) $('#nota').classList.remove('buka'); },
    kosongkan() { S.pesanan = []; S.bayar = null; $('#nota').classList.remove('buka'); gambarNota(); },
    'buka-nota'() { if (!S.pesanan.length) return A['lihat-simpanan'](); $('#nota').classList.add('buka'); }, 'tutup-nota'() { $('#nota').classList.remove('buka'); },
    'simpan-pesanan'() { buka(`<form data-form="simpanan"><h2>Simpan pesanan</h2><label>Nama atau nomor meja<input name="label" required maxlength="40"></label><div class="aksi"><button type="button" data-act="tutup">Batal</button><button class="utama">Simpan pesanan</button></div></form>`, 'kecil'); },
    'lihat-simpanan'() { buka(`<h2>Pesanan disimpan</h2><ul class="simpanan">${S.simpanan.map((s, i) => `<li><div><b>${esc(s.label)}</b><small>${s.isi.map(x => `${x.qty} ${esc(x.nama)}`).join(', ')}</small></div><button class="utama" data-act="lanjut" data-i="${i}">Lanjutkan</button><button data-act="buang" data-i="${i}">Hapus</button></li>`).join('')}</ul><button data-act="tutup">Tutup</button>`); },
    lanjut(e) { if (S.pesanan.length) return toast('Selesaikan atau simpan dulu pesanan yang sedang dibuka.', 1); const s = S.simpanan.splice(e.dataset.i, 1)[0]; S.pesanan = s.isi.flatMap(i => { const m = S.menu.find(x => x.id === i.menu_id); return m ? [{ ...i, harga: m.harga, nama: m.nama }] : []; }); S.tipe = s.tipe; S.bayar = null; lokal.set('simpanan', S.simpanan); tutup(); gambarNota(); },
    buang(e) { S.simpanan.splice(e.dataset.i, 1); lokal.set('simpanan', S.simpanan); gambarNota(); S.simpanan.length ? A['lihat-simpanan']() : tutup(); },
    bayar() { halBayar(); }, metode(e) { S.bayar.metode = e.dataset.v; halBayar(); },
    cepat(e) { S.bayar.dibayar = +e.dataset.v; dlg.querySelector('[name=dibayar]').value = angka(S.bayar.dibayar); hitungBayar(); },
    cetak(e) { cetak(S.trx[e.dataset.id]); }, wa(e) { const t = S.trx[e.dataset.id]; buka(`<h2>Kirim struk</h2><p>${esc(t.nomor)}, ${rp(t.total)}</p>${formWA(t)}<button data-act="tutup">Tutup</button>`, 'kecil'); },
    'hari-geser'(e) { S.tanggal = geser(S.tanggal, +e.dataset.v); tampil(); },
    'lihat-hari'(e) { S.tanggal = e.dataset.v; S.hal = 'hari'; tampil(); },
    saring(e) { S.saring = e.dataset.v; tampil(true); }, catat(e) { formKas(e.dataset.v); },
    batal(e) { buka(`<form data-form="batal" data-id="${e.dataset.id}" data-tabel="${e.dataset.v}"><h2>Batalkan catatan</h2><p>Catatan tetap terlihat dengan coretan, tapi tidak dihitung lagi.</p><label>Alasan<input name="alasan" required maxlength="200" placeholder="Contoh: salah pilih menu"></label><div class="aksi"><button type="button" data-act="tutup">Kembali</button><button class="bahaya">Batalkan catatan</button></div></form>`, 'kecil'); },
    rentang(e) { S.dari = e.dataset.v; S.sampai = tgl(); tampil(); }, csv(e) { csv(e.dataset.v); },
    'ubah-menu'(e) { formMenu(S.menu.find(m => m.id === e.dataset.id)); },
    async tersedia(e) { const m = S.menu.find(x => x.id === e.dataset.id); await D.simpanMenu({ id: m.id, tersedia: !m.tersedia }); toast(`${m.nama} ${m.tersedia ? 'ditandai habis' : 'tersedia lagi'}`); tampil(true); },
    async 'arsip-menu'(e) { if (e.dataset.yakin) { await D.simpanMenu({ id: e.dataset.id, arsip: true }); tutup(); toast('Menu dihapus. Penjualan lamanya tetap tersimpan.'); tampil(true); } else { e.dataset.yakin = 1; e.textContent = 'Yakin hapus?'; } }
  };
  const F = {
    wa(f) {
      const v = f.telepon.value.trim(), n = nomorWA(v), t = S.trx[f.dataset.id];
      if (v && !n) throw new Error('Nomor WhatsApp belum benar. Contoh: 0857 1234 5678');
      // api.whatsapp.com dipakai karena wa.me kadang merusak emoji di komputer
      window.open('https://api.whatsapp.com/send?' + (n ? 'phone=' + n + '&' : '') + 'text=' + encodeURIComponent(teksWA({ ...t, telepon: v })), '_blank', 'noopener');
    },
    async 'masuk-kode'(f) { const u = await D.masukKode(f.kode.value.trim()); if (u) { S.hal = 'kasir'; await mulai(); } },
    async kode(f) {
      const a = S.akun.find(x => x.id === f.dataset.id), n = a ? a.nama : f.nama.value.trim(), k = f.kode.value.trim();
      await D.aturKode(a ? a.id : null, n, k); tampil(true);
      buka(`<div class="beres"><p>Kode untuk ${esc(n)}</p><b>${esc(k)}</b></div><p>Catat atau kirim kode ini ke kasirnya sekarang. Setelah ditutup, kodenya tidak bisa dilihat lagi, hanya bisa diganti.</p><button class="utama" data-act="tutup">Sudah dicatat</button>`, 'kecil');
    },
    async masuk(f) { const u = await D.masuk(f.email.value.trim(), f.sandi.value); if (u) await mulai(); },
    async bayar(f) {
      if ($('#b-ok').disabled) return; const b = S.bayar;
      const telepon = b.telepon.trim(); if (telepon && !nomorWA(telepon)) throw new Error('Nomor WhatsApp belum benar. Contoh: 0857 1234 5678');
      const t = await D.jual({ ...b, tipe: S.tipe, items: S.pesanan.map(i => ({ menu_id: i.menu_id, potongan: i.potongan, qty: i.qty })) });
      if (!t.telepon) t.telepon = telepon;
      S.pesanan = []; S.bayar = null; $('#nota').classList.remove('buka'); gambarNota(); selesai(t); muatSisa().catch(() => {});
    },
    simpanan(f) { S.simpanan.push({ label: f.label.value, tipe: S.tipe, isi: S.pesanan }); lokal.set('simpanan', S.simpanan); S.pesanan = []; S.bayar = null; tutup(); $('#nota').classList.remove('buka'); gambarNota(); toast('Pesanan disimpan'); },
    async kas(f) {
      const n = isiAngka(f.jumlah.value); if (!n) throw new Error('Isi jumlah uangnya dulu.');
      await D.catat({ id: f.dataset.id, jenis: f.dataset.jenis, kategori: f.kategori.value, banyaknya: f.banyaknya ? f.banyaknya.value : '', keterangan: f.keterangan.value, jumlah: n, metode: f.metode.value, tanggal: f.tanggal ? f.tanggal.value : tgl() });
      if (f.tanggal) S.tanggal = f.tanggal.value; tutup(); toast(NAMA_JENIS[f.dataset.jenis] + ' tersimpan'); tampil(true);
    },
    async batal(f) { await D.batalkan(f.dataset.tabel, f.dataset.id, f.alasan.value.trim()); tutup(); toast('Catatan dibatalkan'); tampil(true); },
    async stok(f) { for (const x of f.querySelectorAll('fieldset')) { const a = x.querySelector('[name=siap]').value, b = x.querySelector('[name=rusak]').value; if (a !== '' || b !== '') await D.aturStok(x.dataset.p, +a || 0, +b || 0); } toast('Stok tersimpan'); tampil(true); },
    async modal(f) { await D.bukaLaci(isiAngka(f.modal.value)); toast('Kas dibuka'); tampil(true); },
    async 'tutup-kas'(f) { await D.tutupLaci(isiAngka(f.fisik.value), f.catatan.value); toast('Kas ditutup'); tampil(true); },
    async menu(f) {
      const m = { nama: f.nama.value.trim(), harga: isiAngka(f.harga.value), kategori: f.kategori.value.trim(), isi: f.isi.value.trim(), potongan: [...f.querySelectorAll('[name=potongan]:checked')].map(x => x.value), foto: f.berkas.files[0] ? await kecilkan(f.berkas.files[0]) : (f.querySelector('[name=foto]:checked') || {}).value || '' };
      if (f.dataset.id) m.id = f.dataset.id; else m.urutan = Math.max(0, ...S.menu.map(x => x.urutan)) + 10;
      await D.simpanMenu(m); tutup(); toast('Menu tersimpan'); tampil(true);
    },
    async akun(f) { const a = S.akun.find(x => x.id === f.dataset.id); await D.aturAkun({ id: a.id, nama: f.nama.value.trim(), peran: f.peran.value, aktif: f.aktif.checked }); if (a.id === S.user.id) S.user.nama = f.nama.value.trim(); toast('Akun tersimpan'); tampil(true); }
  };
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-act]'); if (!b || b.disabled) return;
    try { await A[b.dataset.act](b); } catch (x) { toast(x.message, 1); }
  });
  document.addEventListener('submit', async e => {
    const f = e.target; if (!f.dataset.form) return; e.preventDefault();
    if (f.dataset.kirim) return; f.dataset.kirim = 1; const t = f.querySelector('button.utama, button:not([type=button])'); if (t) t.setAttribute('aria-busy', 'true');
    try { await F[f.dataset.form](f); } catch (x) { const s = f.querySelector('.salah'); if (s) s.textContent = x.message; else toast(x.message, 1); }
    delete f.dataset.kirim; if (t) t.removeAttribute('aria-busy');
  });
  document.addEventListener('input', e => {
    const i = e.target;
    if (i.classList.contains('uang')) { const n = isiAngka(i.value); i.value = i.value.replace(/\D/g, '') === '' ? '' : angka(n); }
    if (i.id === 'p-qty') i.value = i.value.replace(/\D/g, '');
    if (i.dataset.qty) {
      i.value = i.value.replace(/\D/g, ''); const n = Math.min(500, isiAngka(i.value)), x = S.pesanan[i.dataset.qty];
      if (n > 0) { if (String(n) !== i.value) i.value = n; x.qty = n; i.closest('li').querySelector('span').textContent = angka(x.harga * n); gambarTotal(); }
    }
    const f = i.form; if (!f) return;
    if (f.dataset.form === 'bayar' && i.name) { S.bayar[i.name] = i.classList.contains('uang') ? isiAngka(i.value) : i.value; hitungBayar(); }
    if (i.name === 'fisik') { const s = isiAngka(i.value) - S.harus, p = $('#selisih'); p.classList.toggle('kurang', s < 0); p.innerHTML = i.value === '' ? '&nbsp;' : s === 0 ? 'Pas, cocok dengan catatan' : `${s > 0 ? 'Lebih' : 'Kurang'} <b>${rp(Math.abs(s))}</b>`; }
  });
  document.addEventListener('focusin', e => { if (e.target.matches('[data-qty], #p-qty')) e.target.select(); });
  document.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.dataset.qty) e.target.blur(); });
  document.addEventListener('change', e => { const q = e.target.dataset.qty; if (q) { e.target.value = S.pesanan[q].qty; cekStok(S.pesanan[q].potongan); } const k = e.target.dataset.ubah; if (!k) return; if (k !== 'orang' && !e.target.value) return; S[k] = e.target.value; tampil(k === 'orang'); });
  mulai();
})();
