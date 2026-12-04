<?php
// ============================================================
//  INSTALASI SPPku - jalankan sekali, lalu HAPUS file ini.
//  /install.php              -> halaman pilihan
//  /install.php?run=1        -> pasang database kosong / migrasi aman
//  /install.php?run=1&demo=1 -> pasang + isi data contoh
// ============================================================
require_once __DIR__ . '/db.php';
header('Content-Type: text/html; charset=utf-8');

$run  = isset($_GET['run']);
$demo = isset($_GET['demo']);
$log  = [];
$error = '';

function page_top(): void {
  echo '<!doctype html><html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Instalasi SPPku</title><style>
  body{font-family:Segoe UI,system-ui,Arial,sans-serif;background:linear-gradient(160deg,#f3fbf7,#e3f5ec);margin:0;min-height:100vh;display:grid;place-items:center;color:#14352b}
  .box{background:#fff;border:1px solid #d6efe3;border-radius:20px;padding:32px;max-width:620px;width:calc(100% - 32px);box-shadow:0 20px 50px rgba(20,120,90,.12)}
  h1{margin:0 0 4px;font-size:22px}.sub{color:#5b7a6e;margin:0 0 20px}
  .btn{display:inline-block;padding:12px 18px;border-radius:12px;text-decoration:none;font-weight:600;margin:4px 8px 4px 0;border:1px solid #1a9a7b;color:#0f6b55;background:#fff}
  .btn.p{background:#1a9a7b;color:#fff}
  ul{padding-left:18px;line-height:1.8}.ok{color:#128a4e}.err{background:#fdecec;border:1px solid #f5c2c2;color:#a02020;padding:12px;border-radius:12px}
  .warn{background:#fff8e6;border:1px solid #f3dfa2;padding:12px;border-radius:12px;margin-top:16px;font-size:14px}code{background:#eef7f2;padding:2px 6px;border-radius:6px}
  </style></head><body><div class="box"><h1>Instalasi SPPku</h1><p class="sub">Madrasah Aliyah Darul Ma\'arif</p>';
}
function page_bottom(): void { echo '</div></body></html>'; }

page_top();

if (!$run) {
  echo '<p>Pilih jenis instalasi. Database <code>' . htmlspecialchars(cfg()['database']) . '</code> akan dibuat otomatis bila belum ada (aman untuk pembaruan skema data lama).</p>
  <a class="btn p" href="?run=1&demo=1">Pasang + data contoh (disarankan untuk mencoba)</a>
  <a class="btn" href="?run=1">Pasang kosong / Perbarui skema</a>
  <div class="warn">Pastikan <b>Apache</b> dan <b>MySQL</b> di XAMPP sudah berjalan. Pengaturan koneksi ada di <code>config.php</code>.</div>';
  page_bottom();
  exit;
}

try {
  $c = cfg();
  $root = new PDO('mysql:host=' . $c['host'] . ';port=' . ($c['port'] ?? 3306) . ';charset=utf8mb4', $c['username'], $c['password'], [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION]);
  $dbname = str_replace('`', '', $c['database']);
  $root->exec("CREATE DATABASE IF NOT EXISTS `$dbname` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
  $log[] = "Database <b>$dbname</b> siap.";

  foreach (schema_sql() as $sql) { pdo()->exec($sql); }
  ensure_schema_migrated();
  $log[] = 'Semua tabel dan migrasi cicilan berhasil disiapkan.';

  // Pengaturan awal
  $defaults = [
    'nama_sekolah' => "Madrasah Aliyah Darul Ma'arif",
    'alamat' => 'Alamat sekolah belum diisi (ubah di menu Pengaturan)',
    'telepon' => '', 'kota' => '', 'kepala' => '', 'bendahara' => '', 'tahun_ajaran' => '2026/2027',
    'schema_version' => '2',
  ];
  foreach ($defaults as $k => $v) { q('INSERT IGNORE INTO settings(k, v) VALUES(?,?)', [$k, $v]); }

  // Akun awal
  if ((int)val('SELECT COUNT(*) FROM users') === 0) {
    q('INSERT INTO users(username, password_hash, nama, role, aktif, must_change, created_at) VALUES(?,?,?,?,1,1,?)',
      ['superadmin', password_hash('12345678', PASSWORD_DEFAULT), 'Super Admin', 'SUPERADMIN', date('Y-m-d H:i:s')]);
    $log[] = 'Akun awal dibuat: <b>superadmin</b> / <b>12345678</b> (wajib diganti saat login pertama).';
  } else {
    $log[] = 'Akun pengguna sudah ada, tidak diubah.';
  }

  // Kelas awal X-1..X-4, XI-1..XI-4, XII-1..XII-4
  if ((int)val('SELECT COUNT(*) FROM kelas') === 0) {
    foreach (['X', 'XI', 'XII'] as $tk) {
      for ($i = 1; $i <= 4; $i++) { q('INSERT INTO kelas(nama, tingkat, wali, aktif) VALUES(?,?,?,1)', [$tk . '-' . $i, $tk, '']); }
    }
    $log[] = 'Kelas contoh X-1 s/d XII-4 dibuat (dapat diubah di menu Kelas).';
  }

  // Jenis biaya awal
  if ((int)val('SELECT COUNT(*) FROM biaya') === 0) {
    q('INSERT INTO biaya(nama, nominal, tingkat, aktif) VALUES(?,?,?,1)', ['SPP Bulanan', 150000, '']);
    q('INSERT INTO biaya(nama, nominal, tingkat, aktif) VALUES(?,?,?,1)', ['Buku', 1000000, '']);
    q('INSERT INTO biaya(nama, nominal, tingkat, aktif) VALUES(?,?,?,1)', ['OSIS', 200000, '']);
    q('INSERT INTO biaya(nama, nominal, tingkat, aktif) VALUES(?,?,?,1)', ['ISMA', 300000, '']);
    $log[] = 'Jenis biaya awal dibuat: SPP Bulanan, Buku, OSIS, ISMA (ubah di menu Jenis Biaya).';
  }

  // Data contoh
  if ($demo) {
    if ((int)val('SELECT COUNT(*) FROM siswa') > 0) {
      $log[] = 'Data contoh dilewati karena sudah ada data siswa.';
    } else {
      mt_srand(2026);
      $lk = ['Ahmad', 'Muhammad', 'Rizki', 'Fajar', 'Dimas', 'Hasan', 'Yusuf', 'Ilham', 'Farhan', 'Rafi', 'Bagas', 'Naufal', 'Zaki', 'Arif', 'Dani'];
      $pr = ['Siti', 'Nur', 'Aisyah', 'Fatimah', 'Dewi', 'Salma', 'Putri', 'Rina', 'Zahra', 'Nadia', 'Laila', 'Aulia', 'Intan', 'Maya', 'Wulan'];
      $bl = ['Pratama', 'Hidayat', 'Ramadhan', 'Saputra', 'Maulana', 'Nugraha', 'Lestari', 'Kurniawan', 'Hakim', 'Fauzi', 'Wahyuni', 'Setiawan', 'Rahmawati', 'Alamsyah', 'Safitri'];
      $kelasRows = rows("SELECT id, nama FROM kelas ORDER BY FIELD(tingkat,'X','XI','XII'), nama");
      $now = date('Y-m-d H:i:s'); $no = 0; $siswaIds = [];
      foreach ($kelasRows as $k) {
        for ($i = 0; $i < 9; $i++) {
          $no++;
          $isL = mt_rand(0, 1) === 1;
          $nama = ($isL ? $lk[array_rand($lk)] : $pr[array_rand($pr)]) . ' ' . $bl[array_rand($bl)];
          $ortu = ($isL ? 'Bpk. ' : 'Ibu ') . $bl[array_rand($bl)];
          q('INSERT INTO siswa(nis, nama, kelas_id, jk, nama_ortu, hp_ortu, aktif, created_at) VALUES(?,?,?,?,?,?,1,?)',
            ['2026' . str_pad((string)$no, 4, '0', STR_PAD_LEFT), $nama, $k['id'], $isL ? 'L' : 'P', $ortu, '0812' . mt_rand(10000000, 99999999), $now]);
          $siswaIds[] = (int)pdo()->lastInsertId();
        }
      }
      $log[] = count($siswaIds) . ' siswa contoh dibuat.';

      // Tagihan SPP 3 bulan terakhir + Buku/OSIS/ISMA untuk bulan berjalan
      $biayaRows = rows('SELECT id, nama, nominal FROM biaya WHERE aktif = 1');
      $periodes = [date('Y-m', strtotime('first day of -2 month')), date('Y-m', strtotime('first day of -1 month')), date('Y-m')];
      $curPer = date('Y-m');
      $ins = pdo()->prepare("INSERT IGNORE INTO tagihan(siswa_id, biaya_id, nama_biaya, periode, nominal, terbayar, sisa, jatuh_tempo, status, created_at) VALUES(?,?,?,?,?,0,?,?,'BELUM',?)");
      foreach ($siswaIds as $sid) {
        foreach ($biayaRows as $b) {
          if ($b['nama'] === 'SPP Bulanan') {
            foreach ($periodes as $per) { $ins->execute([$sid, $b['id'], $b['nama'], $per, $b['nominal'], $b['nominal'], $per . '-10', $now]); }
          } else {
            $ins->execute([$sid, $b['id'], $b['nama'], $curPer, $b['nominal'], $b['nominal'], $curPer . '-20', $now]);
          }
        }
      }
      $log[] = 'Tagihan contoh (SPP + biaya lainnya) dibuat untuk semua siswa.';

      // Sebagian lunas dan sebagian cicilan
      $paid = 0;
      foreach ($siswaIds as $idx => $sid) {
        $r = mt_rand(1, 100);
        if ($r <= 35) {
          $tg = rows("SELECT id, periode, sisa FROM tagihan WHERE siswa_id = ? AND sisa > 0 ORDER BY periode LIMIT 3", [$sid]);
          if ($tg) {
            $tgl = date('Y-m-d', strtotime('-' . mt_rand(1, 10) . ' day'));
            make_payment($sid, array_map(fn($t) => (int)$t['id'], $tg), $tgl, 'Tunai', 0, '', 'superadmin');
            $paid++;
          }
        } elseif ($r <= 70) {
          // Contoh pembayaran cicilan bertahap
          $tg = rows("SELECT id, sisa FROM tagihan WHERE siswa_id = ? AND sisa > 0 ORDER BY nominal DESC LIMIT 2", [$sid]);
          if ($tg) {
            $items = [];
            foreach ($tg as $t) {
              $sisa = (int)$t['sisa'];
              $cicil = (int)(floor($sisa * 0.4 / 10000) * 10000);
              if ($cicil < 10000) { $cicil = (int)floor($sisa / 2); }
              if ($cicil > 0 && $cicil < $sisa) {
                $items[] = ['tagihan_id' => (int)$t['id'], 'nominal' => $cicil];
              }
            }
            if ($items) {
              $tgl1 = date('Y-m-d', strtotime('-' . mt_rand(5, 15) . ' day'));
              make_payment($sid, $items, $tgl1, 'Tunai', 0, 'Cicilan tahap 1', 'superadmin');
              $paid++;
            }
          }
        }
      }
      $log[] = "$paid transaksi pembayaran contoh (lunas & cicilan) dibuat.";
    }
  }
  log_action('installer', 'install', $demo ? 'demo' : 'kosong');
} catch (Throwable $e) {
  $error = $e->getMessage();
}

if ($error) {
  echo '<div class="err"><b>Instalasi gagal:</b><br>' . htmlspecialchars($error) . '</div>
  <p>Periksa bahwa MySQL di XAMPP sudah berjalan dan data di <code>config.php</code> benar, lalu muat ulang halaman ini.</p>';
} else {
  echo '<p class="ok"><b>Instalasi berhasil!</b></p><ul>';
  foreach ($log as $l) { echo '<li>' . $l . '</li>'; }
  echo '</ul><a class="btn p" href="index.php">Buka Aplikasi</a>
  <div class="warn"><b>Penting:</b> hapus file <code>install.php</code> dari folder aplikasi setelah instalasi selesai demi keamanan.</div>';
}
page_bottom();
