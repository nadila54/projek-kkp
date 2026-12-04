<?php
// ============================================================
//  Fungsi inti: koneksi, helper query, skema, migrasi, dan pembayaran
// ============================================================
date_default_timezone_set('Asia/Jakarta');

class AppError extends Exception {}

function cfg(): array {
  static $c = null;
  if ($c === null) { $c = require __DIR__ . '/config.php'; }
  return $c;
}

function pdo(): PDO {
  static $pdo = null;
  if ($pdo === null) {
    $c = cfg();
    $dsn = 'mysql:host=' . $c['host'] . ';port=' . ($c['port'] ?? 3306) . ';dbname=' . $c['database'] . ';charset=utf8mb4';
    $pdo = new PDO($dsn, $c['username'], $c['password'], [
      PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
      PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
      PDO::ATTR_EMULATE_PREPARES   => false,
    ]);
    $pdo->exec("SET time_zone = '+07:00'");
  }
  return $pdo;
}

function q(string $sql, array $args = []): PDOStatement {
  $st = pdo()->prepare($sql);
  $st->execute($args);
  return $st;
}
function rows(string $sql, array $args = []): array { return q($sql, $args)->fetchAll(); }
function row(string $sql, array $args = []) { $r = q($sql, $args)->fetch(); return $r ? $r : null; }
function val(string $sql, array $args = []) { return q($sql, $args)->fetchColumn(); }
function marks(array $list): string { return implode(',', array_fill(0, count($list), '?')); }

function log_action(string $who, string $aksi, $detail = ''): void {
  try {
    if (is_array($detail)) { $detail = json_encode($detail, JSON_UNESCAPED_UNICODE); }
    q('INSERT INTO logs(ts, who, aksi, detail) VALUES(?,?,?,?)', [date('Y-m-d H:i:s'), $who, $aksi, (string)$detail]);
  } catch (Throwable $e) { /* abaikan */ }
}

function settings_all(): array {
  $out = [];
  foreach (rows('SELECT k, v FROM settings') as $r) { $out[$r['k']] = $r['v']; }
  return $out;
}

function derive_tingkat(string $namaKelas): string {
  $n = strtoupper(trim($namaKelas));
  if (preg_match('/^(XII|XI|X)(?![A-Z])/', $n, $m)) { return $m[1]; }
  return '';
}

// ------------------------------------------------------------
//  Skema database
// ------------------------------------------------------------
function schema_sql(): array {
  $t = 'ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci';
  return [
    "CREATE TABLE IF NOT EXISTS settings (k VARCHAR(60) NOT NULL PRIMARY KEY, v TEXT NULL) $t",
    "CREATE TABLE IF NOT EXISTS users (
       id INT AUTO_INCREMENT PRIMARY KEY,
       username VARCHAR(60) NOT NULL UNIQUE,
       password_hash VARCHAR(255) NOT NULL,
       nama VARCHAR(120) NOT NULL DEFAULT '',
       role VARCHAR(20) NOT NULL DEFAULT 'ADMIN',
       aktif TINYINT(1) NOT NULL DEFAULT 1,
       must_change TINYINT(1) NOT NULL DEFAULT 0,
       created_at DATETIME NULL
     ) $t",
    "CREATE TABLE IF NOT EXISTS kelas (
       id INT AUTO_INCREMENT PRIMARY KEY,
       nama VARCHAR(40) NOT NULL UNIQUE,
       tingkat VARCHAR(4) NOT NULL,
       wali VARCHAR(120) NOT NULL DEFAULT '',
       aktif TINYINT(1) NOT NULL DEFAULT 1
     ) $t",
    "CREATE TABLE IF NOT EXISTS siswa (
       id INT AUTO_INCREMENT PRIMARY KEY,
       nis VARCHAR(40) NOT NULL UNIQUE,
       nama VARCHAR(150) NOT NULL,
       kelas_id INT NOT NULL,
       jk CHAR(1) NOT NULL DEFAULT '',
       nama_ortu VARCHAR(150) NOT NULL DEFAULT '',
       hp_ortu VARCHAR(40) NOT NULL DEFAULT '',
       aktif TINYINT(1) NOT NULL DEFAULT 1,
       created_at DATETIME NULL,
       INDEX idx_siswa_kelas (kelas_id),
       INDEX idx_siswa_nama (nama)
     ) $t",
    "CREATE TABLE IF NOT EXISTS biaya (
       id INT AUTO_INCREMENT PRIMARY KEY,
       nama VARCHAR(120) NOT NULL,
       nominal BIGINT NOT NULL DEFAULT 0,
       tingkat VARCHAR(4) NOT NULL DEFAULT '',
       aktif TINYINT(1) NOT NULL DEFAULT 1
     ) $t",
    "CREATE TABLE IF NOT EXISTS tagihan (
       id INT AUTO_INCREMENT PRIMARY KEY,
       siswa_id INT NOT NULL,
       biaya_id INT NOT NULL,
       nama_biaya VARCHAR(120) NOT NULL,
       periode CHAR(7) NOT NULL,
       nominal BIGINT NOT NULL DEFAULT 0,
       terbayar BIGINT NOT NULL DEFAULT 0,
       sisa BIGINT NOT NULL DEFAULT 0,
       jatuh_tempo DATE NULL,
       status VARCHAR(15) NOT NULL DEFAULT 'BELUM',
       pembayaran_id INT NULL,
       paid_at DATE NULL,
       created_at DATETIME NULL,
       UNIQUE KEY uniq_tagihan (siswa_id, biaya_id, periode),
       INDEX idx_tagihan_status (status),
       INDEX idx_tagihan_periode (periode)
     ) $t",
    "CREATE TABLE IF NOT EXISTS pembayaran (
       id INT AUTO_INCREMENT PRIMARY KEY,
       no_kwitansi VARCHAR(30) NOT NULL UNIQUE,
       siswa_id INT NOT NULL,
       nis VARCHAR(40) NOT NULL DEFAULT '',
       nama_siswa VARCHAR(150) NOT NULL DEFAULT '',
       kelas_nama VARCHAR(40) NOT NULL DEFAULT '',
       nama_ortu VARCHAR(150) NOT NULL DEFAULT '',
       tgl_bayar DATE NOT NULL,
       metode VARCHAR(40) NOT NULL DEFAULT 'Tunai',
       total BIGINT NOT NULL DEFAULT 0,
       diterima BIGINT NOT NULL DEFAULT 0,
       catatan VARCHAR(255) NOT NULL DEFAULT '',
       status VARCHAR(10) NOT NULL DEFAULT 'SAH',
       dibuat_oleh VARCHAR(100) NOT NULL DEFAULT '',
       created_at DATETIME NULL,
       INDEX idx_bayar_siswa (siswa_id),
       INDEX idx_bayar_tgl (tgl_bayar)
     ) $t",
    "CREATE TABLE IF NOT EXISTS pembayaran_item (
       id INT AUTO_INCREMENT PRIMARY KEY,
       pembayaran_id INT NOT NULL,
       tagihan_id INT NOT NULL,
       nama_biaya VARCHAR(120) NOT NULL,
       periode CHAR(7) NOT NULL,
       nominal BIGINT NOT NULL DEFAULT 0,
       tagihan_nominal BIGINT NOT NULL DEFAULT 0,
       sisa_sesudah BIGINT NOT NULL DEFAULT 0,
       INDEX idx_item_bayar (pembayaran_id),
       INDEX idx_item_tagihan (tagihan_id)
     ) $t",
    "CREATE TABLE IF NOT EXISTS logs (
       id BIGINT AUTO_INCREMENT PRIMARY KEY,
       ts DATETIME NULL,
       who VARCHAR(100) NOT NULL DEFAULT '',
       aksi VARCHAR(60) NOT NULL DEFAULT '',
       detail TEXT NULL
     ) $t",
  ];
}

// ------------------------------------------------------------
//  Migrasi skema aman (tanpa menghapus data lama)
// ------------------------------------------------------------
function table_has_column(string $table, string $column): bool {
  return (int)val(
    'SELECT COUNT(*) FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?',
    [$table, $column]
  ) > 0;
}

function table_has_index(string $table, string $indexName): bool {
  return (int)val(
    'SELECT COUNT(*) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND INDEX_NAME = ?',
    [$table, $indexName]
  ) > 0;
}

function sync_tagihan_item_balances(int $tagihanId): void {
  $t = row('SELECT id, nominal FROM tagihan WHERE id = ?', [$tagihanId]);
  if (!$t) { return; }
  $nominal = (int)$t['nominal'];
  $items = rows(
    "SELECT i.id, i.nominal, p.status
     FROM pembayaran_item i
     JOIN pembayaran p ON p.id = i.pembayaran_id
     WHERE i.tagihan_id = ?
     ORDER BY p.tgl_bayar ASC, p.id ASC, i.id ASC",
    [$tagihanId]
  );
  $paid = 0;
  foreach ($items as $it) {
    if ($it['status'] === 'SAH') {
      $paid += (int)$it['nominal'];
      $sisa = max(0, $nominal - $paid);
      q('UPDATE pembayaran_item SET tagihan_nominal = ?, sisa_sesudah = ? WHERE id = ?', [$nominal, $sisa, $it['id']]);
    } else {
      q('UPDATE pembayaran_item SET tagihan_nominal = ? WHERE id = ? AND tagihan_nominal = 0', [$nominal, $it['id']]);
    }
  }
}

function recalc_tagihan(int $tagihanId): ?array {
  $t = row('SELECT * FROM tagihan WHERE id = ? FOR UPDATE', [$tagihanId]);
  if (!$t) { return null; }
  $nominal = (int)$t['nominal'];
  $paid = (int)val(
    "SELECT COALESCE(SUM(i.nominal), 0)
     FROM pembayaran_item i
     JOIN pembayaran p ON p.id = i.pembayaran_id
     WHERE i.tagihan_id = ? AND p.status = 'SAH'",
    [$tagihanId]
  );
  $terbayar = min($nominal, max(0, $paid));
  $sisa = max(0, $nominal - $terbayar);
  $last = row(
    "SELECT p.id, p.tgl_bayar
     FROM pembayaran_item i
     JOIN pembayaran p ON p.id = i.pembayaran_id
     WHERE i.tagihan_id = ? AND p.status = 'SAH'
     ORDER BY p.tgl_bayar DESC, p.id DESC, i.id DESC
     LIMIT 1",
    [$tagihanId]
  );

  if ($terbayar <= 0) {
    $status = 'BELUM';
    $paidAt = null;
    $lastPid = null;
  } elseif ($sisa <= 0) {
    $status = 'LUNAS';
    $paidAt = $last ? $last['tgl_bayar'] : ($t['paid_at'] ?: date('Y-m-d'));
    $lastPid = $last ? (int)$last['id'] : null;
  } else {
    $status = 'CICILAN';
    $paidAt = null;
    $lastPid = $last ? (int)$last['id'] : null;
  }

  q(
    'UPDATE tagihan SET terbayar = ?, sisa = ?, status = ?, pembayaran_id = ?, paid_at = ? WHERE id = ?',
    [$terbayar, $sisa, $status, $lastPid, $paidAt, $tagihanId]
  );
  sync_tagihan_item_balances($tagihanId);
  return ['terbayar' => $terbayar, 'sisa' => $sisa, 'status' => $status];
}

function ensure_schema_migrated(): void {
  static $done = false;
  if ($done) { return; }
  $done = true;

  try {
    $ver = (int)val("SELECT v FROM settings WHERE k = 'schema_version'");
    $hasCols = table_has_column('tagihan', 'terbayar')
      && table_has_column('tagihan', 'sisa')
      && table_has_column('pembayaran_item', 'tagihan_nominal')
      && table_has_column('pembayaran_item', 'sisa_sesudah');
    if ($ver >= 2 && $hasCols) { return; }

    if (!table_has_column('tagihan', 'terbayar')) {
      pdo()->exec('ALTER TABLE tagihan ADD COLUMN terbayar BIGINT NOT NULL DEFAULT 0 AFTER nominal');
    }
    if (!table_has_column('tagihan', 'sisa')) {
      pdo()->exec('ALTER TABLE tagihan ADD COLUMN sisa BIGINT NOT NULL DEFAULT 0 AFTER terbayar');
    }
    pdo()->exec("ALTER TABLE tagihan MODIFY COLUMN status VARCHAR(15) NOT NULL DEFAULT 'BELUM'");

    if (!table_has_column('pembayaran_item', 'tagihan_nominal')) {
      pdo()->exec('ALTER TABLE pembayaran_item ADD COLUMN tagihan_nominal BIGINT NOT NULL DEFAULT 0 AFTER nominal');
    }
    if (!table_has_column('pembayaran_item', 'sisa_sesudah')) {
      pdo()->exec('ALTER TABLE pembayaran_item ADD COLUMN sisa_sesudah BIGINT NOT NULL DEFAULT 0 AFTER tagihan_nominal');
    }
    if (!table_has_index('pembayaran_item', 'idx_item_tagihan')) {
      pdo()->exec('ALTER TABLE pembayaran_item ADD INDEX idx_item_tagihan (tagihan_id)');
    }

    // Backfill data tagihan lama secara aman tanpa menghapus riwayat apapun
    pdo()->exec(
      "UPDATE tagihan t
       LEFT JOIN (
         SELECT i.tagihan_id, COALESCE(SUM(i.nominal), 0) AS total_bayar
         FROM pembayaran_item i
         JOIN pembayaran p ON p.id = i.pembayaran_id
         WHERE p.status = 'SAH'
         GROUP BY i.tagihan_id
       ) x ON x.tagihan_id = t.id
       SET t.terbayar = CASE
         WHEN COALESCE(x.total_bayar, 0) > 0 THEN LEAST(t.nominal, x.total_bayar)
         WHEN t.status = 'LUNAS' THEN t.nominal
         ELSE 0
       END"
    );

    pdo()->exec(
      "UPDATE tagihan SET
         sisa = GREATEST(0, nominal - terbayar),
         status = CASE
           WHEN terbayar <= 0 THEN 'BELUM'
           WHEN terbayar >= nominal THEN 'LUNAS'
           ELSE 'CICILAN'
         END"
    );

    // Hitung sisa_sesudah pada setiap item pembayaran lama secara kronologis
    $tagihanIds = rows('SELECT DISTINCT tagihan_id FROM pembayaran_item');
    foreach ($tagihanIds as $rowTid) {
      sync_tagihan_item_balances((int)$rowTid['tagihan_id']);
    }

    q("INSERT INTO settings(k, v) VALUES('schema_version', '2') ON DUPLICATE KEY UPDATE v = '2'");
  } catch (Throwable $e) {
    // Jika database belum terpasang, biarkan installer/API menanganinya
  }
}

// ------------------------------------------------------------
//  Pembuatan pembayaran + kwitansi (mendukung lunas & cicilan)
// ------------------------------------------------------------
function next_kwitansi_no(string $tgl): string {
  $prefix = 'KW-' . date('Ym', strtotime($tgl)) . '-';
  $last = val('SELECT no_kwitansi FROM pembayaran WHERE no_kwitansi LIKE ? ORDER BY no_kwitansi DESC LIMIT 1 FOR UPDATE', [$prefix . '%']);
  $seq = $last ? ((int)substr((string)$last, -4)) + 1 : 1;
  return $prefix . str_pad((string)$seq, 4, '0', STR_PAD_LEFT);
}

/**
 * Mencatat pembayaran penuh maupun cicilan (partial payment).
 * $itemsOrIds dapat berupa:
 * - [['tagihan_id' => 1, 'nominal' => 200000], ...]
 * - atau [1, 2, ...] (membayar seluruh sisa tagihan)
 */
function make_payment(int $siswaId, array $itemsOrIds, string $tgl, string $metode, int $diterima, string $catatan, string $by): array {
  $reqMap = []; // tagihan_id => int|null (null = bayar penuh sisa)
  foreach ($itemsOrIds as $entry) {
    if (is_array($entry)) {
      $tid = (int)($entry['tagihan_id'] ?? $entry['id'] ?? 0);
      $nom = (int)($entry['nominal'] ?? 0);
      if ($tid <= 0) { continue; }
      if ($nom <= 0) { throw new AppError('Nominal cicilan harus lebih dari Rp 0.'); }
      $reqMap[$tid] = ($reqMap[$tid] ?? 0) + $nom;
    } else {
      $tid = (int)$entry;
      if ($tid <= 0) { continue; }
      if (!array_key_exists($tid, $reqMap)) { $reqMap[$tid] = null; }
    }
  }

  $tagihanIds = array_keys($reqMap);
  if (!$tagihanIds) { throw new AppError('Pilih minimal satu tagihan yang akan dibayar.'); }
  if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $tgl)) { throw new AppError('Tanggal pembayaran tidak valid.'); }
  $metode = trim($metode) !== '' ? trim($metode) : 'Tunai';

  $db = pdo();
  $db->beginTransaction();
  try {
    $list = rows(
      'SELECT * FROM tagihan WHERE id IN (' . marks($tagihanIds) . ') AND siswa_id = ? FOR UPDATE',
      array_merge($tagihanIds, [$siswaId])
    );
    if (count($list) !== count($tagihanIds)) {
      throw new AppError('Sebagian tagihan tidak ditemukan. Muat ulang halaman lalu coba lagi.');
    }

    // Hitung ulang total terbayar valid agar saldo selalu akurat
    $paidRows = rows(
      "SELECT i.tagihan_id, COALESCE(SUM(i.nominal), 0) AS paid
       FROM pembayaran_item i
       JOIN pembayaran p ON p.id = i.pembayaran_id
       WHERE i.tagihan_id IN (" . marks($tagihanIds) . ") AND p.status = 'SAH'
       GROUP BY i.tagihan_id",
      $tagihanIds
    );
    $paidMap = [];
    foreach ($paidRows as $pr) { $paidMap[(int)$pr['tagihan_id']] = (int)$pr['paid']; }

    $total = 0;
    $plan = [];
    foreach ($list as $t) {
      $tid = (int)$t['id'];
      $tagihanNominal = (int)$t['nominal'];
      $sudahBayar = $paidMap[$tid] ?? 0;
      $sisaSekarang = max(0, $tagihanNominal - $sudahBayar);

      if ($sisaSekarang <= 0 || $t['status'] === 'LUNAS') {
        throw new AppError("Tagihan {$t['nama_biaya']} sudah lunas.");
      }

      $payNominal = $reqMap[$tid] === null ? $sisaSekarang : (int)$reqMap[$tid];
      if ($payNominal <= 0) {
        throw new AppError("Nominal pembayaran untuk {$t['nama_biaya']} harus lebih dari 0.");
      }
      if ($payNominal > $sisaSekarang) {
        throw new AppError(
          "Pembayaran {$t['nama_biaya']} (Rp " . number_format($payNominal, 0, ',', '.') .
          ") melebihi sisa tagihan (Rp " . number_format($sisaSekarang, 0, ',', '.') . ")."
        );
      }

      $total += $payNominal;
      $plan[] = [
        'tagihan' => $t,
        'pay_nominal' => $payNominal,
        'tagihan_nominal' => $tagihanNominal,
        'sisa_sesudah' => $sisaSekarang - $payNominal,
      ];
    }

    if ($diterima <= 0) { $diterima = $total; }
    if ($diterima < $total) { throw new AppError('Uang diterima kurang dari total pembayaran.'); }

    $s = row('SELECT s.*, k.nama AS kelas_nama FROM siswa s JOIN kelas k ON k.id = s.kelas_id WHERE s.id = ?', [$siswaId]);
    if (!$s) { throw new AppError('Siswa tidak ditemukan.'); }

    $no = next_kwitansi_no($tgl);
    q(
      'INSERT INTO pembayaran(no_kwitansi, siswa_id, nis, nama_siswa, kelas_nama, nama_ortu, tgl_bayar, metode, total, diterima, catatan, status, dibuat_oleh, created_at)
       VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)',
      [$no, $siswaId, $s['nis'], $s['nama'], $s['kelas_nama'], $s['nama_ortu'], $tgl, $metode, $total, $diterima, mb_substr($catatan, 0, 250), 'SAH', $by, date('Y-m-d H:i:s')]
    );
    $pid = (int)$db->lastInsertId();

    foreach ($plan as $item) {
      $t = $item['tagihan'];
      q(
        'INSERT INTO pembayaran_item(pembayaran_id, tagihan_id, nama_biaya, periode, nominal, tagihan_nominal, sisa_sesudah) VALUES(?,?,?,?,?,?,?)',
        [$pid, $t['id'], $t['nama_biaya'], $t['periode'], $item['pay_nominal'], $item['tagihan_nominal'], $item['sisa_sesudah']]
      );
      recalc_tagihan((int)$t['id']);
    }

    $db->commit();
    return ['id' => $pid, 'no_kwitansi' => $no, 'total' => $total];
  } catch (Throwable $e) {
    if ($db->inTransaction()) { $db->rollBack(); }
    throw $e;
  }
}
