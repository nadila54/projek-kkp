<?php
// ============================================================
//  API JSON - semua aksi aplikasi SPPku
// ============================================================
require_once __DIR__ . '/db.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

session_name('SPPKUSESS');
session_set_cookie_params(['lifetime' => 0, 'path' => '/', 'httponly' => true, 'samesite' => 'Lax']);
session_start();

function out(array $data): void {
  echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
  exit;
}
function ok(array $extra = []): array { return array_merge(['ok' => true], $extra); }
function fail(string $msg, array $extra = []): array { return array_merge(['ok' => false, 'message' => $msg], $extra); }
function s($v): string { return trim((string)$v); }
function flag($v, bool $default = true): int {
  if ($v === null || $v === '') { return $default ? 1 : 0; }
  if ($v === false || $v === 0 || $v === '0' || $v === 'false') { return 0; }
  return 1;
}

function current_user() {
  if (empty($_SESSION['uid'])) { return null; }
  $u = row('SELECT id, username, nama, role, aktif, must_change FROM users WHERE id = ?', [(int)$_SESSION['uid']]);
  if (!$u || !(int)$u['aktif']) { return null; }
  return $u;
}
function need_login(): array {
  $u = current_user();
  if (!$u) { out(['ok' => false, 'code' => 'AUTH', 'message' => 'Sesi berakhir. Silakan login ulang.']); }
  return $u;
}
function need_role(array $me, array $roles): void {
  if (!in_array($me['role'], $roles, true)) { throw new AppError('Akses ditolak untuk peran Anda.'); }
}
const WRITERS = ['SUPERADMIN', 'ADMIN'];

function me_payload(array $u): array {
  return ['id' => (int)$u['id'], 'username' => $u['username'], 'nama' => $u['nama'], 'role' => $u['role'], 'must_change' => (bool)$u['must_change']];
}

function page_args(array $p, int $defLimit = 25): array {
  $page = max(1, (int)($p['page'] ?? 1));
  $limit = max(1, min(5000, (int)($p['limit'] ?? $defLimit)));
  return [$page, $limit, ($page - 1) * $limit];
}
function page_out(array $items, int $total, int $page, int $limit, array $extra = []): array {
  return ok(array_merge(['items' => $items, 'total' => $total, 'page' => $page, 'limit' => $limit, 'pages' => max(1, (int)ceil($total / $limit))], $extra));
}
const ORDER_KELAS = "FIELD(k.tingkat,'X','XI','XII'), LENGTH(k.nama), k.nama";

// ------------------------------------------------------------
//  Helper riwayat cicilan per tagihan
// ------------------------------------------------------------
function attach_cicilan_history(array $tagihanRows): array {
  if (!$tagihanRows) { return []; }
  $tids = array_values(array_unique(array_map(static fn($t) => (int)$t['id'], $tagihanRows)));
  $nomMap = [];
  foreach ($tagihanRows as $t) { $nomMap[(int)$t['id']] = (int)$t['nominal']; }

  $itemRows = rows(
    "SELECT i.id, i.pembayaran_id, i.tagihan_id, i.nominal,
            p.no_kwitansi, p.tgl_bayar, p.metode, p.status, p.dibuat_oleh, p.catatan
     FROM pembayaran_item i
     JOIN pembayaran p ON p.id = i.pembayaran_id
     WHERE i.tagihan_id IN (" . marks($tids) . ")
     ORDER BY p.tgl_bayar ASC, p.id ASC, i.id ASC",
    $tids
  );

  $running = [];
  $histMap = [];
  foreach ($itemRows as $it) {
    $tid = (int)$it['tagihan_id'];
    $tagNom = $nomMap[$tid] ?? 0;
    $paidAmt = (int)$it['nominal'];
    if (!isset($running[$tid])) { $running[$tid] = 0; }

    $sisaAfter = null;
    if ($it['status'] === 'SAH') {
      $running[$tid] += $paidAmt;
      $sisaAfter = max(0, $tagNom - $running[$tid]);
    }

    $histMap[$tid][] = [
      'id' => (int)$it['id'],
      'pembayaran_id' => (int)$it['pembayaran_id'],
      'no_kwitansi' => $it['no_kwitansi'],
      'tgl_bayar' => $it['tgl_bayar'],
      'metode' => $it['metode'],
      'nominal' => $paidAmt,
      'sisa' => $sisaAfter,
      'status' => $it['status'],
      'dibuat_oleh' => $it['dibuat_oleh'],
      'catatan' => $it['catatan'],
    ];
  }

  foreach ($tagihanRows as &$t) {
    $tid = (int)$t['id'];
    $t['nominal'] = (int)$t['nominal'];
    $t['terbayar'] = (int)$t['terbayar'];
    $t['sisa'] = (int)$t['sisa'];
    $t['cicilan'] = $histMap[$tid] ?? [];
  }
  unset($t);
  return $tagihanRows;
}

// ------------------------------------------------------------
//  AUTH
// ------------------------------------------------------------
function a_auth_login(array $p): array {
  $username = strtolower(s($p['username'] ?? ''));
  $pass = (string)($p['password'] ?? '');
  if ($username === '' || $pass === '') { return fail('Username dan password wajib diisi.'); }
  $u = row('SELECT * FROM users WHERE username = ? AND aktif = 1', [$username]);
  if (!$u || !password_verify($pass, $u['password_hash'])) { return fail('Username atau password salah.'); }
  session_regenerate_id(true);
  $_SESSION['uid'] = (int)$u['id'];
  log_action($u['username'], 'login');
  return ok(['me' => me_payload($u), 'settings' => settings_all()]);
}
function a_auth_me(): array {
  $u = current_user();
  if (!$u) { return ok(['me' => null]); }
  return ok(['me' => me_payload($u), 'settings' => settings_all()]);
}
function a_auth_logout(): array {
  $_SESSION = [];
  session_destroy();
  return ok();
}
function a_auth_change_password(array $me, array $p): array {
  $old = (string)($p['old'] ?? ''); $new = (string)($p['new'] ?? '');
  if (strlen($new) < 6) { return fail('Password baru minimal 6 karakter.'); }
  $u = row('SELECT * FROM users WHERE id = ?', [$me['id']]);
  if (!password_verify($old, $u['password_hash'])) { return fail('Password lama salah.'); }
  q('UPDATE users SET password_hash = ?, must_change = 0 WHERE id = ?', [password_hash($new, PASSWORD_DEFAULT), $me['id']]);
  log_action($me['username'], 'ganti_password');
  return ok();
}

// ------------------------------------------------------------
//  DASHBOARD
// ------------------------------------------------------------
function a_dash_summary(): array {
  $year = (int)date('Y');
  $ym = date('Y-m');
  $today = date('Y-m-d');

  $sw = row("SELECT COUNT(*) AS total, COALESCE(SUM(jk='L'),0) AS l, COALESCE(SUM(jk='P'),0) AS p FROM siswa WHERE aktif = 1");
  $kelasTotal = (int)val('SELECT COUNT(*) FROM kelas WHERE aktif = 1');
  $tingkat = rows("SELECT k.tingkat, COUNT(s.id) AS total FROM kelas k LEFT JOIN siswa s ON s.kelas_id = k.id AND s.aktif = 1 GROUP BY k.tingkat ORDER BY FIELD(k.tingkat,'X','XI','XII')");
  $perKelas = rows("SELECT k.id, k.nama, k.tingkat, COUNT(s.id) AS total FROM kelas k LEFT JOIN siswa s ON s.kelas_id = k.id AND s.aktif = 1 WHERE k.aktif = 1 GROUP BY k.id, k.nama, k.tingkat ORDER BY " . ORDER_KELAS);
  $tg = row("SELECT COUNT(*) AS total,
               COALESCE(SUM(status='LUNAS'),0) AS lunas,
               COALESCE(SUM(status='CICILAN'),0) AS cicilan,
               COALESCE(SUM(status='BELUM'),0) AS belum_bayar,
               COALESCE(SUM(sisa > 0),0) AS belum,
               COALESCE(SUM(nominal),0) AS nominal_total,
               COALESCE(SUM(terbayar),0) AS nominal_lunas,
               COALESCE(SUM(sisa),0) AS nominal_belum
             FROM tagihan");
  $menunggak = (int)val("SELECT COUNT(DISTINCT t.siswa_id) FROM tagihan t JOIN siswa s ON s.id = t.siswa_id WHERE t.sisa > 0 AND s.aktif = 1");
  $bulanIni = row("SELECT COALESCE(SUM(total),0) AS terima, COUNT(*) AS trx FROM pembayaran WHERE status='SAH' AND DATE_FORMAT(tgl_bayar,'%Y-%m') = ?", [$ym]);
  $hariIni = row("SELECT COALESCE(SUM(total),0) AS terima, COUNT(*) AS trx FROM pembayaran WHERE status='SAH' AND tgl_bayar = ?", [$today]);

  $ditagih = []; $diterima = [];
  foreach (rows("SELECT periode, SUM(nominal) AS n FROM tagihan WHERE periode LIKE ? GROUP BY periode", [$year . '-%']) as $r) { $ditagih[$r['periode']] = (int)$r['n']; }
  foreach (rows("SELECT DATE_FORMAT(tgl_bayar,'%Y-%m') AS b, SUM(total) AS n FROM pembayaran WHERE status='SAH' AND YEAR(tgl_bayar) = ? GROUP BY b", [$year]) as $r) { $diterima[$r['b']] = (int)$r['n']; }
  $series = [];
  for ($m = 1; $m <= 12; $m++) {
    $key = sprintf('%04d-%02d', $year, $m);
    $series[] = ['bulan' => $key, 'ditagih' => $ditagih[$key] ?? 0, 'diterima' => $diterima[$key] ?? 0];
  }

  $top = rows("SELECT s.id, s.nis, s.nama, k.nama AS kelas_nama, COUNT(*) AS belum_count, SUM(t.sisa) AS belum_total
               FROM tagihan t JOIN siswa s ON s.id = t.siswa_id JOIN kelas k ON k.id = s.kelas_id
               WHERE t.sisa > 0 AND s.aktif = 1 GROUP BY s.id, s.nis, s.nama, k.nama ORDER BY belum_total DESC, s.nama LIMIT 5");
  $recent = rows("SELECT id, no_kwitansi, nama_siswa, kelas_nama, total, tgl_bayar, created_at FROM pembayaran WHERE status='SAH' ORDER BY id DESC LIMIT 5");

  return ok([
    'siswa_total' => (int)$sw['total'], 'siswa_l' => (int)$sw['l'], 'siswa_p' => (int)$sw['p'],
    'kelas_total' => $kelasTotal, 'tingkat' => $tingkat, 'per_kelas' => $perKelas,
    'tagihan' => $tg, 'menunggak_siswa' => $menunggak,
    'bulan_ini' => $bulanIni, 'hari_ini' => $hariIni, 'year' => $year,
    'series' => $series, 'top' => $top, 'recent' => $recent,
  ]);
}

// ------------------------------------------------------------
//  KELAS
// ------------------------------------------------------------
function a_kelas_list(): array {
  $items = rows("SELECT k.*,
      (SELECT COUNT(*) FROM siswa s WHERE s.kelas_id = k.id AND s.aktif = 1) AS jumlah_siswa,
      (SELECT COUNT(DISTINCT t.siswa_id) FROM tagihan t JOIN siswa s ON s.id = t.siswa_id WHERE s.kelas_id = k.id AND s.aktif = 1 AND t.sisa > 0) AS menunggak,
      (SELECT COALESCE(SUM(t.sisa),0) FROM tagihan t JOIN siswa s ON s.id = t.siswa_id WHERE s.kelas_id = k.id AND s.aktif = 1 AND t.sisa > 0) AS total_belum
    FROM kelas k ORDER BY " . ORDER_KELAS);
  return ok(['items' => $items]);
}
function a_kelas_save(array $me, array $p): array {
  need_role($me, WRITERS);
  $id = (int)($p['id'] ?? 0);
  $nama = strtoupper(preg_replace('/\s+/', ' ', s($p['nama'] ?? '')));
  $tingkat = strtoupper(s($p['tingkat'] ?? ''));
  if ($nama === '') { return fail('Nama kelas wajib diisi.'); }
  if (!in_array($tingkat, ['X', 'XI', 'XII'], true)) { $tingkat = derive_tingkat($nama); }
  if ($tingkat === '') { return fail('Tingkat kelas harus X, XI, atau XII.'); }
  $dup = row('SELECT id FROM kelas WHERE nama = ? AND id <> ?', [$nama, $id]);
  if ($dup) { return fail('Nama kelas sudah dipakai.'); }
  if ($id > 0) {
    q('UPDATE kelas SET nama = ?, tingkat = ?, wali = ?, aktif = ? WHERE id = ?', [$nama, $tingkat, s($p['wali'] ?? ''), flag($p['aktif'] ?? null), $id]);
  } else {
    q('INSERT INTO kelas(nama, tingkat, wali, aktif) VALUES(?,?,?,1)', [$nama, $tingkat, s($p['wali'] ?? '')]);
    $id = (int)pdo()->lastInsertId();
  }
  log_action($me['username'], 'kelas_simpan', $nama);
  return ok(['id' => $id]);
}
function a_kelas_delete(array $me, array $p): array {
  need_role($me, WRITERS);
  $id = (int)($p['id'] ?? 0);
  if ((int)val('SELECT COUNT(*) FROM siswa WHERE kelas_id = ?', [$id]) > 0) {
    return fail('Kelas masih memiliki siswa. Pindahkan atau hapus siswanya terlebih dahulu.');
  }
  q('DELETE FROM kelas WHERE id = ?', [$id]);
  log_action($me['username'], 'kelas_hapus', $id);
  return ok();
}

// ------------------------------------------------------------
//  SISWA
// ------------------------------------------------------------
function a_siswa_list(array $p): array {
  [$page, $limit, $offset] = page_args($p, 25);
  $w = ['1=1']; $args = [];
  $qtxt = s($p['q'] ?? '');
  if ($qtxt !== '') {
    $like = '%' . $qtxt . '%';
    $w[] = '(s.nama LIKE ? OR s.nis LIKE ? OR s.nama_ortu LIKE ?)';
    array_push($args, $like, $like, $like);
  }
  $tingkat = strtoupper(s($p['tingkat'] ?? ''));
  if ($tingkat !== '') { $w[] = 'k.tingkat = ?'; $args[] = $tingkat; }
  if ((int)($p['kelas_id'] ?? 0) > 0) { $w[] = 's.kelas_id = ?'; $args[] = (int)$p['kelas_id']; }
  if (s($p['aktif'] ?? '') !== 'semua') { $w[] = 's.aktif = 1'; }

  $periode = s($p['periode'] ?? '');
  $pc = ''; $pargs = [];
  if (preg_match('/^\d{4}-\d{2}$/', $periode)) { $pc = ' AND periode = ?'; $pargs = [$periode]; }

  $sub = "SELECT s.*, k.nama AS kelas_nama, k.tingkat,
      COALESCE(tg.total_tagihan, 0) AS total_tagihan,
      COALESCE(tg.belum_count, 0) AS belum_count,
      COALESCE(tg.cicilan_count, 0) AS cicilan_count,
      COALESCE(tg.nominal_total, 0) AS nominal_total,
      COALESCE(tg.terbayar_total, 0) AS terbayar_total,
      COALESCE(tg.belum_total, 0) AS belum_total
    FROM siswa s
    JOIN kelas k ON k.id = s.kelas_id
    LEFT JOIN (
      SELECT siswa_id,
        COUNT(*) AS total_tagihan,
        SUM(CASE WHEN sisa > 0 THEN 1 ELSE 0 END) AS belum_count,
        SUM(CASE WHEN status = 'CICILAN' THEN 1 ELSE 0 END) AS cicilan_count,
        COALESCE(SUM(nominal), 0) AS nominal_total,
        COALESCE(SUM(terbayar), 0) AS terbayar_total,
        COALESCE(SUM(sisa), 0) AS belum_total
      FROM tagihan
      WHERE 1=1 $pc
      GROUP BY siswa_id
    ) tg ON tg.siswa_id = s.id
    WHERE " . implode(' AND ', $w);
  $allArgs = array_merge($pargs, $args);

  $status = s($p['status'] ?? '');
  $outer = '';
  if ($status === 'belum') { $outer = 'WHERE belum_count > 0'; }
  elseif ($status === 'belum_bayar') { $outer = 'WHERE total_tagihan > 0 AND terbayar_total = 0'; }
  elseif ($status === 'cicilan') { $outer = 'WHERE cicilan_count > 0'; }
  elseif ($status === 'lunas') { $outer = 'WHERE total_tagihan > 0 AND belum_count = 0'; }
  elseif ($status === 'tanpa') { $outer = 'WHERE total_tagihan = 0'; }

  $total = (int)val("SELECT COUNT(*) FROM ($sub) z $outer", $allArgs);
  $items = rows("SELECT * FROM ($sub) z $outer ORDER BY FIELD(tingkat,'X','XI','XII'), LENGTH(kelas_nama), kelas_nama, nama LIMIT $limit OFFSET $offset", $allArgs);
  return page_out($items, $total, $page, $limit);
}

function a_siswa_search(array $p): array {
  $qtxt = s($p['q'] ?? '');
  $limit = max(1, min(30, (int)($p['limit'] ?? 10)));
  $w = ['s.aktif = 1']; $args = [];
  if ($qtxt !== '') {
    $like = '%' . $qtxt . '%';
    $w[] = '(s.nama LIKE ? OR s.nis LIKE ?)';
    array_push($args, $like, $like);
  }
  if ((int)($p['kelas_id'] ?? 0) > 0) { $w[] = 's.kelas_id = ?'; $args[] = (int)$p['kelas_id']; }
  $items = rows("SELECT s.id, s.nis, s.nama, s.jk, s.nama_ortu, k.nama AS kelas_nama, k.tingkat,
      (SELECT COUNT(*) FROM tagihan t WHERE t.siswa_id = s.id AND t.sisa > 0) AS belum_count,
      (SELECT COALESCE(SUM(t.sisa),0) FROM tagihan t WHERE t.siswa_id = s.id AND t.sisa > 0) AS belum_total
    FROM siswa s JOIN kelas k ON k.id = s.kelas_id WHERE " . implode(' AND ', $w) . " ORDER BY s.nama LIMIT $limit", $args);
  return ok(['items' => $items]);
}

function norm_jk(string $v): string {
  $v = strtoupper(trim($v));
  if (in_array($v, ['L', 'LK', 'LAKI-LAKI', 'LAKI', 'PRIA', 'M', 'MALE'], true)) { return 'L'; }
  if (in_array($v, ['P', 'PR', 'PEREMPUAN', 'WANITA', 'F', 'FEMALE'], true)) { return 'P'; }
  return '';
}

function a_siswa_save(array $me, array $p): array {
  need_role($me, WRITERS);
  $id = (int)($p['id'] ?? 0);
  $nis = s($p['nis'] ?? ''); $nama = s($p['nama'] ?? ''); $kelasId = (int)($p['kelas_id'] ?? 0);
  if ($nis === '' || $nama === '' || $kelasId <= 0) { return fail('NIS, nama, dan kelas wajib diisi.'); }
  if (!row('SELECT id FROM kelas WHERE id = ?', [$kelasId])) { return fail('Kelas tidak ditemukan.'); }
  if (row('SELECT id FROM siswa WHERE nis = ? AND id <> ?', [$nis, $id])) { return fail('NIS sudah dipakai siswa lain.'); }
  $jk = norm_jk(s($p['jk'] ?? ''));
  if ($id > 0) {
    q('UPDATE siswa SET nis=?, nama=?, kelas_id=?, jk=?, nama_ortu=?, hp_ortu=?, aktif=? WHERE id=?',
      [$nis, $nama, $kelasId, $jk, s($p['nama_ortu'] ?? ''), s($p['hp_ortu'] ?? ''), flag($p['aktif'] ?? null), $id]);
  } else {
    q('INSERT INTO siswa(nis, nama, kelas_id, jk, nama_ortu, hp_ortu, aktif, created_at) VALUES(?,?,?,?,?,?,1,?)',
      [$nis, $nama, $kelasId, $jk, s($p['nama_ortu'] ?? ''), s($p['hp_ortu'] ?? ''), date('Y-m-d H:i:s')]);
    $id = (int)pdo()->lastInsertId();
  }
  log_action($me['username'], 'siswa_simpan', $nis . ' ' . $nama);
  return ok(['id' => $id]);
}

function a_siswa_delete(array $me, array $p): array {
  need_role($me, WRITERS);
  $id = (int)($p['id'] ?? 0);
  $adaBayar = (int)val('SELECT COUNT(*) FROM pembayaran WHERE siswa_id = ?', [$id]);
  if ($adaBayar > 0) {
    q('UPDATE siswa SET aktif = 0 WHERE id = ?', [$id]);
    log_action($me['username'], 'siswa_nonaktif', $id);
    return ok(['nonaktif' => true, 'message' => 'Siswa sudah punya riwayat pembayaran, jadi dinonaktifkan (data pembayaran tetap tersimpan).']);
  }
  $db = pdo();
  $db->beginTransaction();
  try {
    q('DELETE FROM tagihan WHERE siswa_id = ?', [$id]);
    q('DELETE FROM siswa WHERE id = ?', [$id]);
    $db->commit();
  } catch (Throwable $e) { if ($db->inTransaction()) { $db->rollBack(); } throw $e; }
  log_action($me['username'], 'siswa_hapus', $id);
  return ok(['nonaktif' => false]);
}

function a_siswa_import(array $me, array $p): array {
  need_role($me, WRITERS);
  $data = $p['rows'] ?? [];
  if (!is_array($data) || !$data) { return fail('Tidak ada data untuk diimpor.'); }
  $buatKelas = flag($p['buat_kelas'] ?? null) === 1;
  $update = flag($p['update'] ?? null) === 1;

  $kelasMap = [];
  foreach (rows('SELECT id, nama FROM kelas') as $k) { $kelasMap[strtoupper($k['nama'])] = (int)$k['id']; }
  $nisMap = [];
  foreach (rows('SELECT id, nis FROM siswa') as $r) { $nisMap[strtolower($r['nis'])] = (int)$r['id']; }

  $ditambah = 0; $diperbarui = 0; $dilewati = 0; $errors = [];
  $db = pdo();
  $db->beginTransaction();
  try {
    foreach ($data as $r) {
      $baris = (int)($r['baris'] ?? 0);
      $nis = s($r['nis'] ?? ''); $nama = s($r['nama'] ?? '');
      $kelas = strtoupper(preg_replace('/\s+/', ' ', s($r['kelas'] ?? '')));
      if ($nis === '' || $nama === '' || $kelas === '') {
        $errors[] = ['baris' => $baris, 'pesan' => 'NIS, nama, dan kelas wajib terisi.']; $dilewati++; continue;
      }
      if (!isset($kelasMap[$kelas])) {
        $tk = derive_tingkat($kelas);
        if (!$buatKelas) { $errors[] = ['baris' => $baris, 'pesan' => "Kelas '$kelas' belum ada."]; $dilewati++; continue; }
        if ($tk === '') { $errors[] = ['baris' => $baris, 'pesan' => "Kelas '$kelas' tidak dikenali (harus diawali X, XI, atau XII)."]; $dilewati++; continue; }
        q('INSERT INTO kelas(nama, tingkat, wali, aktif) VALUES(?,?,?,1)', [$kelas, $tk, '']);
        $kelasMap[$kelas] = (int)$db->lastInsertId();
      }
      $kid = $kelasMap[$kelas];
      $jk = norm_jk(s($r['jk'] ?? ''));
      $ortu = s($r['nama_ortu'] ?? ''); $hp = s($r['hp_ortu'] ?? '');
      $key = strtolower($nis);
      if (isset($nisMap[$key])) {
        if (!$update) { $dilewati++; continue; }
        q('UPDATE siswa SET nama=?, kelas_id=?, jk=?, nama_ortu=?, hp_ortu=?, aktif=1 WHERE id=?', [$nama, $kid, $jk, $ortu, $hp, $nisMap[$key]]);
        $diperbarui++;
      } else {
        q('INSERT INTO siswa(nis, nama, kelas_id, jk, nama_ortu, hp_ortu, aktif, created_at) VALUES(?,?,?,?,?,?,1,?)', [$nis, $nama, $kid, $jk, $ortu, $hp, date('Y-m-d H:i:s')]);
        $nisMap[$key] = (int)$db->lastInsertId();
        $ditambah++;
      }
    }
    $db->commit();
  } catch (Throwable $e) { if ($db->inTransaction()) { $db->rollBack(); } throw $e; }
  log_action($me['username'], 'siswa_import', "tambah=$ditambah, perbarui=$diperbarui, lewati=$dilewati");
  return ok(['ditambah' => $ditambah, 'diperbarui' => $diperbarui, 'dilewati' => $dilewati, 'errors' => array_slice($errors, 0, 50)]);
}

// ------------------------------------------------------------
//  JENIS BIAYA
// ------------------------------------------------------------
function a_biaya_list(): array {
  return ok(['items' => rows('SELECT b.*, (SELECT COUNT(*) FROM tagihan t WHERE t.biaya_id = b.id) AS dipakai FROM biaya b ORDER BY b.aktif DESC, b.nama')]);
}
function a_biaya_save(array $me, array $p): array {
  need_role($me, WRITERS);
  $id = (int)($p['id'] ?? 0);
  $nama = s($p['nama'] ?? ''); $nominal = (int)($p['nominal'] ?? 0);
  $tingkat = strtoupper(s($p['tingkat'] ?? ''));
  if (!in_array($tingkat, ['X', 'XI', 'XII'], true)) { $tingkat = ''; }
  if ($nama === '' || $nominal <= 0) { return fail('Nama biaya dan nominal (lebih dari 0) wajib diisi.'); }
  if ($id > 0) {
    q('UPDATE biaya SET nama=?, nominal=?, tingkat=?, aktif=? WHERE id=?', [$nama, $nominal, $tingkat, flag($p['aktif'] ?? null), $id]);
  } else {
    q('INSERT INTO biaya(nama, nominal, tingkat, aktif) VALUES(?,?,?,1)', [$nama, $nominal, $tingkat]);
    $id = (int)pdo()->lastInsertId();
  }
  log_action($me['username'], 'biaya_simpan', $nama);
  return ok(['id' => $id]);
}
function a_biaya_delete(array $me, array $p): array {
  need_role($me, WRITERS);
  $id = (int)($p['id'] ?? 0);
  if ((int)val('SELECT COUNT(*) FROM tagihan WHERE biaya_id = ?', [$id]) > 0) {
    return fail('Biaya ini sudah dipakai pada tagihan. Nonaktifkan saja (jangan dihapus).');
  }
  q('DELETE FROM biaya WHERE id = ?', [$id]);
  return ok();
}

// ------------------------------------------------------------
//  TAGIHAN
// ------------------------------------------------------------
function a_tagihan_list(array $p): array {
  [$page, $limit, $offset] = page_args($p, 25);
  $w = ['1=1']; $args = [];
  $qtxt = s($p['q'] ?? '');
  if ($qtxt !== '') {
    $like = '%' . $qtxt . '%';
    $w[] = '(s.nama LIKE ? OR s.nis LIKE ? OR t.nama_biaya LIKE ?)';
    array_push($args, $like, $like, $like);
  }
  $tingkat = strtoupper(s($p['tingkat'] ?? ''));
  if ($tingkat !== '') { $w[] = 'k.tingkat = ?'; $args[] = $tingkat; }
  if ((int)($p['kelas_id'] ?? 0) > 0) { $w[] = 's.kelas_id = ?'; $args[] = (int)$p['kelas_id']; }
  if ((int)($p['siswa_id'] ?? 0) > 0) { $w[] = 't.siswa_id = ?'; $args[] = (int)$p['siswa_id']; }
  if ((int)($p['biaya_id'] ?? 0) > 0) { $w[] = 't.biaya_id = ?'; $args[] = (int)$p['biaya_id']; }
  $status = strtoupper(s($p['status'] ?? ''));
  if ($status === 'BELUM BAYAR') { $status = 'BELUM'; }
  if ($status === 'BELUM' || $status === 'CICILAN' || $status === 'LUNAS') {
    $w[] = 't.status = ?'; $args[] = $status;
  } elseif ($status === 'BELUM_LUNAS') {
    $w[] = 't.sisa > 0';
  }
  $periode = s($p['periode'] ?? '');
  if (preg_match('/^\d{4}-\d{2}$/', $periode)) { $w[] = 't.periode = ?'; $args[] = $periode; }
  $where = implode(' AND ', $w);
  $from = "FROM tagihan t JOIN siswa s ON s.id = t.siswa_id JOIN kelas k ON k.id = s.kelas_id WHERE $where";

  $sum = row("SELECT COUNT(*) AS total,
                COALESCE(SUM(t.nominal),0) AS nominal,
                COALESCE(SUM(t.terbayar),0) AS terbayar_nominal,
                COALESCE(SUM(t.sisa),0) AS belum_nominal,
                COALESCE(SUM(t.terbayar),0) AS lunas_nominal
              $from", $args);
  $items = rows("SELECT t.*, s.nama AS nama_siswa, s.nis, k.nama AS kelas_nama, k.tingkat $from
                 ORDER BY t.periode DESC, FIELD(k.tingkat,'X','XI','XII'), LENGTH(k.nama), k.nama, s.nama, t.nama_biaya LIMIT $limit OFFSET $offset", $args);
  return page_out($items, (int)$sum['total'], $page, $limit, ['ringkasan' => $sum]);
}

function a_tagihan_generate(array $me, array $p): array {
  need_role($me, WRITERS);
  $periode = s($p['periode'] ?? '');
  if (!preg_match('/^\d{4}-(0[1-9]|1[0-2])$/', $periode)) { return fail('Periode harus berformat bulan-tahun yang valid.'); }
  $biayaIds = array_values(array_unique(array_filter(array_map('intval', (array)($p['biaya_ids'] ?? [])))));
  if (!$biayaIds) { return fail('Pilih minimal satu jenis biaya.'); }
  $jt = s($p['jatuh_tempo'] ?? '');
  if ($jt !== '' && !preg_match('/^\d{4}-\d{2}-\d{2}$/', $jt)) { return fail('Tanggal jatuh tempo tidak valid.'); }

  $scope = s($p['scope'] ?? 'semua');
  $w = ['s.aktif = 1']; $args = [];
  if ($scope === 'siswa') { $w[] = 's.id = ?'; $args[] = (int)($p['siswa_id'] ?? 0); }
  elseif ($scope === 'kelas') { $w[] = 's.kelas_id = ?'; $args[] = (int)($p['kelas_id'] ?? 0); }
  elseif ($scope === 'tingkat') { $w[] = 'k.tingkat = ?'; $args[] = strtoupper(s($p['tingkat'] ?? '')); }
  $students = rows('SELECT s.id, k.tingkat FROM siswa s JOIN kelas k ON k.id = s.kelas_id WHERE ' . implode(' AND ', $w), $args);
  if (!$students) { return fail('Tidak ada siswa aktif pada pilihan tersebut.'); }
  $biaya = rows('SELECT * FROM biaya WHERE aktif = 1 AND id IN (' . marks($biayaIds) . ')', $biayaIds);
  if (!$biaya) { return fail('Jenis biaya yang dipilih tidak aktif.'); }

  $db = pdo(); $dibuat = 0; $dicoba = 0;
  $db->beginTransaction();
  try {
    $ins = $db->prepare("INSERT IGNORE INTO tagihan(siswa_id, biaya_id, nama_biaya, periode, nominal, terbayar, sisa, jatuh_tempo, status, created_at) VALUES(?,?,?,?,?,0,?,?,'BELUM',?)");
    $now = date('Y-m-d H:i:s');
    foreach ($students as $st) {
      foreach ($biaya as $b) {
        if ($b['tingkat'] !== '' && $b['tingkat'] !== $st['tingkat']) { continue; }
        $dicoba++;
        $ins->execute([$st['id'], $b['id'], $b['nama'], $periode, $b['nominal'], $b['nominal'], $jt !== '' ? $jt : null, $now]);
        $dibuat += $ins->rowCount();
      }
    }
    $db->commit();
  } catch (Throwable $e) { if ($db->inTransaction()) { $db->rollBack(); } throw $e; }
  log_action($me['username'], 'tagihan_generate', "periode=$periode dibuat=$dibuat");
  return ok(['dibuat' => $dibuat, 'dilewati' => $dicoba - $dibuat]);
}

function a_tagihan_delete(array $me, array $p): array {
  need_role($me, WRITERS);
  $id = (int)($p['id'] ?? 0);
  $t = row('SELECT status, terbayar FROM tagihan WHERE id = ?', [$id]);
  if (!$t) { return fail('Tagihan tidak ditemukan.'); }
  if ($t['status'] === 'LUNAS' || $t['status'] === 'CICILAN' || (int)$t['terbayar'] > 0) {
    return fail('Tagihan yang sudah memiliki pembayaran (cicilan/lunas) tidak dapat dihapus. Batalkan pembayarannya terlebih dahulu.');
  }
  q('DELETE FROM tagihan WHERE id = ?', [$id]);
  return ok();
}

function a_tagihan_riwayat(array $p): array {
  $id = (int)($p['tagihan_id'] ?? 0);
  $t = row(
    'SELECT t.*, s.nis, s.nama AS nama_siswa, k.nama AS kelas_nama
     FROM tagihan t
     JOIN siswa s ON s.id = t.siswa_id
     JOIN kelas k ON k.id = s.kelas_id
     WHERE t.id = ?',
    [$id]
  );
  if (!$t) { return fail('Tagihan tidak ditemukan.'); }
  $enriched = attach_cicilan_history([$t]);
  return ok(['tagihan' => $enriched[0]]);
}

function a_siswa_tagihan(array $p): array {
  $id = (int)($p['siswa_id'] ?? 0);
  $s = row('SELECT s.*, k.nama AS kelas_nama, k.tingkat FROM siswa s JOIN kelas k ON k.id = s.kelas_id WHERE s.id = ?', [$id]);
  if (!$s) { return fail('Siswa tidak ditemukan.'); }

  $allTagihan = rows(
    "SELECT * FROM tagihan WHERE siswa_id = ? ORDER BY FIELD(status, 'CICILAN', 'BELUM', 'LUNAS'), periode, nama_biaya",
    [$id]
  );
  $allTagihan = attach_cicilan_history($allTagihan);
  $belum = array_values(array_filter($allTagihan, static fn($t) => (int)$t['sisa'] > 0));

  $totalTagihan = 0; $totalTerbayar = 0; $totalSisa = 0;
  foreach ($allTagihan as $t) {
    $totalTagihan += (int)$t['nominal'];
    $totalTerbayar += (int)$t['terbayar'];
    $totalSisa += (int)$t['sisa'];
  }

  $riwayat = rows(
    "SELECT p.id, p.no_kwitansi, p.tgl_bayar, p.metode, p.total, p.status, p.catatan,
            (SELECT GROUP_CONCAT(CONCAT(i.nama_biaya, ' ', i.periode) ORDER BY i.periode SEPARATOR ', ')
             FROM pembayaran_item i WHERE i.pembayaran_id = p.id) AS rincian
     FROM pembayaran p
     WHERE p.siswa_id = ?
     ORDER BY p.id DESC LIMIT 30",
    [$id]
  );

  return ok([
    'siswa' => $s,
    'tagihan' => $allTagihan,
    'belum' => $belum,
    'summary' => [
      'total_tagihan' => $totalTagihan,
      'total_terbayar' => $totalTerbayar,
      'total_sisa' => $totalSisa,
    ],
    'riwayat' => $riwayat,
  ]);
}

// ------------------------------------------------------------
//  PEMBAYARAN
// ------------------------------------------------------------
function a_bayar_create(array $me, array $p): array {
  need_role($me, WRITERS);
  $itemsOrIds = !empty($p['items']) && is_array($p['items']) ? $p['items'] : (array)($p['tagihan_ids'] ?? []);
  $res = make_payment(
    (int)($p['siswa_id'] ?? 0),
    $itemsOrIds,
    s($p['tgl_bayar'] ?? date('Y-m-d')),
    s($p['metode'] ?? 'Tunai'),
    (int)($p['diterima'] ?? 0),
    s($p['catatan'] ?? ''),
    $me['username']
  );
  log_action($me['username'], 'bayar', $res['no_kwitansi'] . ' total=' . $res['total']);
  return ok($res);
}

function a_bayar_list(array $p): array {
  [$page, $limit, $offset] = page_args($p, 25);
  $w = ['1=1']; $args = [];
  $qtxt = s($p['q'] ?? '');
  if ($qtxt !== '') {
    $like = '%' . $qtxt . '%';
    $w[] = '(b.nama_siswa LIKE ? OR b.nis LIKE ? OR b.no_kwitansi LIKE ?)';
    array_push($args, $like, $like, $like);
  }
  if (preg_match('/^\d{4}-\d{2}-\d{2}$/', s($p['dari'] ?? ''))) { $w[] = 'b.tgl_bayar >= ?'; $args[] = $p['dari']; }
  if (preg_match('/^\d{4}-\d{2}-\d{2}$/', s($p['sampai'] ?? ''))) { $w[] = 'b.tgl_bayar <= ?'; $args[] = $p['sampai']; }
  $tingkat = strtoupper(s($p['tingkat'] ?? ''));
  if ($tingkat !== '') { $w[] = 'k.tingkat = ?'; $args[] = $tingkat; }
  if ((int)($p['kelas_id'] ?? 0) > 0) { $w[] = 's.kelas_id = ?'; $args[] = (int)$p['kelas_id']; }

  $periode = s($p['periode'] ?? '');
  $biayaId = (int)($p['biaya_id'] ?? 0);
  if (preg_match('/^\d{4}-\d{2}$/', $periode) || $biayaId > 0) {
    $subW = ['pi.pembayaran_id = b.id'];
    if (preg_match('/^\d{4}-\d{2}$/', $periode)) { $subW[] = 'pi.periode = ?'; $args[] = $periode; }
    if ($biayaId > 0) { $subW[] = 't.biaya_id = ?'; $args[] = $biayaId; }
    $w[] = 'EXISTS (SELECT 1 FROM pembayaran_item pi LEFT JOIN tagihan t ON t.id = pi.tagihan_id WHERE ' . implode(' AND ', $subW) . ')';
  }

  $where = implode(' AND ', $w);
  $from = "FROM pembayaran b LEFT JOIN siswa s ON s.id = b.siswa_id LEFT JOIN kelas k ON k.id = s.kelas_id WHERE $where";
  $sum = row("SELECT COUNT(*) AS total, COALESCE(SUM(CASE WHEN b.status='SAH' THEN b.total ELSE 0 END),0) AS jumlah $from", $args);
  $items = rows("SELECT b.*,
      (SELECT GROUP_CONCAT(CONCAT(i.nama_biaya, ' ', i.periode, ' (Rp ', REPLACE(FORMAT(i.nominal, 0), ',', '.'), ')') ORDER BY i.periode, i.nama_biaya SEPARATOR ', ') FROM pembayaran_item i WHERE i.pembayaran_id = b.id) AS rincian
      $from ORDER BY b.id DESC LIMIT $limit OFFSET $offset", $args);
  return page_out($items, (int)$sum['total'], $page, $limit, ['jumlah_total' => (int)$sum['jumlah']]);
}

function a_bayar_export(array $p): array {
  return a_laporan_export($p);
}

function a_laporan_export(array $p): array {
  $qtxt = s($p['q'] ?? '');
  $tingkat = strtoupper(s($p['tingkat'] ?? ''));
  $kelasId = (int)($p['kelas_id'] ?? 0);
  $periode = s($p['periode'] ?? '');
  $biayaId = (int)($p['biaya_id'] ?? 0);
  $statusFilter = strtoupper(s($p['status'] ?? ''));
  if ($statusFilter === 'BELUM BAYAR') { $statusFilter = 'BELUM'; }
  $dari = s($p['dari'] ?? '');
  $sampai = s($p['sampai'] ?? '');
  if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $dari)) { $dari = ''; }
  if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $sampai)) { $sampai = ''; }
  if (!preg_match('/^\d{4}-\d{2}$/', $periode)) { $periode = ''; }

  // 1. Tentukan kolom jenis biaya secara dinamis dari master biaya & tagihan
  $feeNames = [];
  $seenFee = [];
  if ($biayaId > 0) {
    $b = row('SELECT nama FROM biaya WHERE id = ?', [$biayaId]);
    if ($b) {
      $nm = trim((string)$b['nama']);
      $feeNames[] = $nm;
      $seenFee[strtolower($nm)] = $nm;
    }
    foreach (rows('SELECT DISTINCT nama_biaya FROM tagihan WHERE biaya_id = ?', [$biayaId]) as $tr) {
      $nm = trim((string)$tr['nama_biaya']);
      if ($nm !== '' && !isset($seenFee[strtolower($nm)])) {
        $feeNames[] = $nm;
        $seenFee[strtolower($nm)] = $nm;
      }
    }
  } else {
    foreach (rows('SELECT nama FROM biaya ORDER BY id') as $b) {
      $nm = trim((string)$b['nama']);
      if ($nm !== '' && !isset($seenFee[strtolower($nm)])) {
        $feeNames[] = $nm;
        $seenFee[strtolower($nm)] = $nm;
      }
    }
    foreach (rows('SELECT DISTINCT nama_biaya FROM tagihan ORDER BY nama_biaya') as $tr) {
      $nm = trim((string)$tr['nama_biaya']);
      if ($nm !== '' && !isset($seenFee[strtolower($nm)])) {
        $feeNames[] = $nm;
        $seenFee[strtolower($nm)] = $nm;
      }
    }
  }

  // 2. Ambil daftar siswa sesuai filter kelas/tingkat/pencarian
  $swW = ['s.aktif = 1']; $swArgs = [];
  if ($tingkat !== '') { $swW[] = 'k.tingkat = ?'; $swArgs[] = $tingkat; }
  if ($kelasId > 0) { $swW[] = 's.kelas_id = ?'; $swArgs[] = $kelasId; }
  if ($qtxt !== '') {
    $like = '%' . $qtxt . '%';
    $swW[] = '(s.nama LIKE ? OR s.nis LIKE ? OR EXISTS (SELECT 1 FROM pembayaran px WHERE px.siswa_id = s.id AND px.no_kwitansi LIKE ?))';
    array_push($swArgs, $like, $like, $like);
  }
  $students = rows(
    "SELECT s.id, s.nis, s.nama, k.nama AS kelas_nama, k.tingkat
     FROM siswa s
     JOIN kelas k ON k.id = s.kelas_id
     WHERE " . implode(' AND ', $swW) . "
     ORDER BY " . ORDER_KELAS . ", s.nama",
    $swArgs
  );

  $studentIds = array_map(static fn($s) => (int)$s['id'], $students);
  $tagihanByStudent = [];
  if ($studentIds) {
    $tw = ['t.siswa_id IN (' . marks($studentIds) . ')'];
    $tArgs = $studentIds;
    if ($periode !== '') { $tw[] = 't.periode = ?'; $tArgs[] = $periode; }
    if ($biayaId > 0) { $tw[] = 't.biaya_id = ?'; $tArgs[] = $biayaId; }

    $tRows = rows('SELECT t.* FROM tagihan t WHERE ' . implode(' AND ', $tw) . ' ORDER BY t.periode, t.nama_biaya', $tArgs);
    foreach ($tRows as $t) {
      $tagihanByStudent[(int)$t['siswa_id']][] = $t;
    }
  }

  // Jika filter dari/sampai dipakai pada Riwayat, cari siswa yg bertransaksi pada rentang tersebut
  $siswaInDateRange = null;
  if (($dari !== '' || $sampai !== '') && s($p['source'] ?? '') === 'riwayat') {
    $dw = ["b.status = 'SAH'"]; $dArgs = [];
    if ($dari !== '') { $dw[] = 'b.tgl_bayar >= ?'; $dArgs[] = $dari; }
    if ($sampai !== '') { $dw[] = 'b.tgl_bayar <= ?'; $dArgs[] = $sampai; }
    if ($qtxt !== '') {
      $like = '%' . $qtxt . '%';
      $dw[] = '(b.nama_siswa LIKE ? OR b.nis LIKE ? OR b.no_kwitansi LIKE ?)';
      array_push($dArgs, $like, $like, $like);
    }
    $siswaInDateRange = [];
    foreach (rows('SELECT DISTINCT b.siswa_id FROM pembayaran b WHERE ' . implode(' AND ', $dw), $dArgs) as $dr) {
      $siswaInDateRange[(int)$dr['siswa_id']] = true;
    }
  }

  // 3. Bangun baris REKAP SISWA (format horizontal: 1 baris = 1 siswa)
  $rekap = [];
  $grandTagihan = 0; $grandDibayar = 0; $grandSisa = 0;

  foreach ($students as $st) {
    $sid = (int)$st['id'];
    if ($siswaInDateRange !== null && !isset($siswaInDateRange[$sid])) { continue; }
    $tList = $tagihanByStudent[$sid] ?? [];
    if (($periode !== '' || $biayaId > 0 || $statusFilter !== '') && !$tList && $statusFilter !== 'TANPA') {
      continue;
    }

    $biayaAgg = [];
    foreach ($feeNames as $fn) {
      $biayaAgg[$fn] = ['tagihan' => 0, 'dibayar' => 0, 'sisa' => 0];
    }

    $totTag = 0; $totDib = 0; $totSisa = 0;
    foreach ($tList as $t) {
      $rawName = trim((string)$t['nama_biaya']);
      $key = $seenFee[strtolower($rawName)] ?? $rawName;
      if (!isset($biayaAgg[$key])) {
        $feeNames[] = $key;
        $seenFee[strtolower($rawName)] = $key;
        $biayaAgg[$key] = ['tagihan' => 0, 'dibayar' => 0, 'sisa' => 0];
      }
      $nom = (int)$t['nominal'];
      $dib = (int)$t['terbayar'];
      $sis = (int)$t['sisa'];
      $biayaAgg[$key]['tagihan'] += $nom;
      $biayaAgg[$key]['dibayar'] += $dib;
      $biayaAgg[$key]['sisa'] += $sis;
      $totTag += $nom;
      $totDib += $dib;
      $totSisa += $sis;
    }

    if ($totTag === 0) { $stLabel = 'BELUM ADA TAGIHAN'; }
    elseif ($totSisa <= 0) { $stLabel = 'LUNAS'; }
    elseif ($totDib > 0) { $stLabel = 'CICILAN'; }
    else { $stLabel = 'BELUM BAYAR'; }

    if ($statusFilter === 'BELUM' && $stLabel !== 'BELUM BAYAR') { continue; }
    if ($statusFilter === 'CICILAN' && $stLabel !== 'CICILAN') { continue; }
    if ($statusFilter === 'LUNAS' && $stLabel !== 'LUNAS') { continue; }
    if ($statusFilter === 'BELUM_LUNAS' && !in_array($stLabel, ['BELUM BAYAR', 'CICILAN'], true)) { continue; }
    if ($statusFilter === 'TANPA' && $stLabel !== 'BELUM ADA TAGIHAN') { continue; }

    $grandTagihan += $totTag;
    $grandDibayar += $totDib;
    $grandSisa += $totSisa;

    $rekap[] = [
      'siswa_id' => $sid,
      'nis' => $st['nis'],
      'nama' => $st['nama'],
      'kelas' => $st['kelas_nama'],
      'tingkat' => $st['tingkat'],
      'biaya' => $biayaAgg,
      'total_tagihan' => $totTag,
      'total_dibayar' => $totDib,
      'total_sisa' => $totSisa,
      'status' => $stLabel,
    ];
  }

  // 4. Bangun DETAIL PEMBAYARAN (Sheet 2: rincian seluruh transaksi cicilan)
  $pw = ["b.status = 'SAH'"]; $pArgs = [];
  if ($tingkat !== '') { $pw[] = 'k.tingkat = ?'; $pArgs[] = $tingkat; }
  if ($kelasId > 0) { $pw[] = 's.kelas_id = ?'; $pArgs[] = $kelasId; }
  if ($periode !== '') { $pw[] = 'i.periode = ?'; $pArgs[] = $periode; }
  if ($biayaId > 0) { $pw[] = 't.biaya_id = ?'; $pArgs[] = $biayaId; }
  if ($qtxt !== '') {
    $like = '%' . $qtxt . '%';
    $pw[] = '(b.nama_siswa LIKE ? OR b.nis LIKE ? OR b.no_kwitansi LIKE ?)';
    array_push($pArgs, $like, $like, $like);
  }

  $rawDetails = rows(
    "SELECT i.id, i.pembayaran_id, i.tagihan_id, i.nama_biaya, i.periode, i.nominal AS bayar_nominal,
            COALESCE(t.nominal, i.tagihan_nominal, i.nominal) AS tagihan_nominal,
            b.no_kwitansi, b.tgl_bayar, b.metode, b.nis, b.nama_siswa, b.kelas_nama, b.dibuat_oleh, b.catatan
     FROM pembayaran_item i
     JOIN pembayaran b ON b.id = i.pembayaran_id
     LEFT JOIN tagihan t ON t.id = i.tagihan_id
     LEFT JOIN siswa s ON s.id = b.siswa_id
     LEFT JOIN kelas k ON k.id = s.kelas_id
     WHERE " . implode(' AND ', $pw) . "
     ORDER BY b.tgl_bayar ASC, b.id ASC, i.id ASC",
    $pArgs
  );

  // Hitung sisa tagihan berjalannya secara kronologis per tagihan_id
  $runningPaid = [];
  $details = [];
  $detailTotalBayar = 0;
  foreach ($rawDetails as $d) {
    $tid = (int)$d['tagihan_id'];
    $tagNom = (int)$d['tagihan_nominal'];
    $payNom = (int)$d['bayar_nominal'];
    $runningPaid[$tid] = ($runningPaid[$tid] ?? 0) + $payNom;
    $sisaAfter = max(0, $tagNom - $runningPaid[$tid]);

    if ($dari !== '' && $d['tgl_bayar'] < $dari) { continue; }
    if ($sampai !== '' && $d['tgl_bayar'] > $sampai) { continue; }

    $detailTotalBayar += $payNom;
    $details[] = [
      'tgl_bayar' => $d['tgl_bayar'],
      'no_kwitansi' => $d['no_kwitansi'],
      'nis' => $d['nis'],
      'nama_siswa' => $d['nama_siswa'],
      'kelas_nama' => $d['kelas_nama'],
      'nama_biaya' => $d['nama_biaya'],
      'periode' => $d['periode'],
      'tagihan_nominal' => $tagNom,
      'bayar_nominal' => $payNom,
      'sisa_tagihan' => $sisaAfter,
      'status_tagihan' => $sisaAfter <= 0 ? 'LUNAS' : 'CICILAN',
      'metode' => $d['metode'],
      'dibuat_oleh' => $d['dibuat_oleh'],
      'catatan' => $d['catatan'],
    ];
  }

  $kelasNama = $kelasId > 0 ? (string)val('SELECT nama FROM kelas WHERE id = ?', [$kelasId]) : '';
  $biayaNama = $biayaId > 0 ? (string)val('SELECT nama FROM biaya WHERE id = ?', [$biayaId]) : '';

  return ok([
    'fee_names' => array_values($feeNames),
    'rekap' => $rekap,
    'details' => $details,
    'totals' => [
      'tagihan' => $grandTagihan,
      'dibayar' => $grandDibayar,
      'sisa' => $grandSisa,
      'detail_dibayar' => $detailTotalBayar,
    ],
    'filters' => [
      'kelas' => $kelasNama,
      'tingkat' => $tingkat,
      'periode' => $periode,
      'biaya' => $biayaNama,
      'status' => $statusFilter,
      'dari' => $dari,
      'sampai' => $sampai,
      'q' => $qtxt,
    ],
    'sekolah' => settings_all(),
  ]);
}

function a_bayar_get(array $p): array {
  $id = (int)($p['id'] ?? 0);
  $b = row('SELECT * FROM pembayaran WHERE id = ?', [$id]);
  if (!$b) { return fail('Data pembayaran tidak ditemukan.'); }
  $items = rows(
    'SELECT i.*, COALESCE(t.nominal, NULLIF(i.tagihan_nominal, 0), i.nominal) AS tagihan_nominal_cur,
            COALESCE(t.sisa, i.sisa_sesudah) AS tagihan_sisa_cur
     FROM pembayaran_item i
     LEFT JOIN tagihan t ON t.id = i.tagihan_id
     WHERE i.pembayaran_id = ?
     ORDER BY i.periode, i.nama_biaya',
    [$id]
  );

  // Hitung sisa tagihan tepat sesudah transaksi ini
  foreach ($items as &$it) {
    $tid = (int)$it['tagihan_id'];
    $tagNom = (int)$it['tagihan_nominal_cur'];
    $it['tagihan_nominal'] = $tagNom;
    if ($b['status'] === 'SAH' && $tid > 0) {
      $paidUpTo = (int)val(
        "SELECT COALESCE(SUM(pi.nominal), 0)
         FROM pembayaran_item pi
         JOIN pembayaran p ON p.id = pi.pembayaran_id
         WHERE pi.tagihan_id = ? AND p.status = 'SAH'
           AND (p.tgl_bayar < ? OR (p.tgl_bayar = ? AND (p.id < ? OR (p.id = ? AND pi.id <= ?))))",
        [$tid, $b['tgl_bayar'], $b['tgl_bayar'], $b['id'], $b['id'], $it['id']]
      );
      $it['terbayar_sd'] = min($tagNom, $paidUpTo);
      $it['sisa_sesudah'] = max(0, $tagNom - $it['terbayar_sd']);
    } else {
      $it['terbayar_sd'] = (int)$it['nominal'];
      $it['sisa_sesudah'] = (int)$it['sisa_sesudah'];
    }
  }
  unset($it);

  return ok(['pembayaran' => $b, 'items' => $items, 'sekolah' => settings_all()]);
}

function a_bayar_batal(array $me, array $p): array {
  need_role($me, WRITERS);
  $id = (int)($p['id'] ?? 0);
  $db = pdo();
  $db->beginTransaction();
  try {
    $b = row('SELECT * FROM pembayaran WHERE id = ? FOR UPDATE', [$id]);
    if (!$b) { throw new AppError('Pembayaran tidak ditemukan.'); }
    if ($b['status'] === 'BATAL') { throw new AppError('Pembayaran ini sudah dibatalkan.'); }

    $itemTagihan = rows('SELECT DISTINCT tagihan_id FROM pembayaran_item WHERE pembayaran_id = ?', [$id]);
    $tids = array_values(array_filter(array_map(static fn($r) => (int)$r['tagihan_id'], $itemTagihan)));
    if (!$tids) {
      $legacy = rows('SELECT id FROM tagihan WHERE pembayaran_id = ?', [$id]);
      $tids = array_map(static fn($r) => (int)$r['id'], $legacy);
    }

    q(
      "UPDATE pembayaran SET status = 'BATAL', catatan = ? WHERE id = ?",
      [mb_substr(trim($b['catatan'] . ' [Dibatalkan oleh ' . $me['username'] . ' ' . date('d/m/Y H:i') . ']'), 0, 250), $id]
    );

    foreach ($tids as $tid) {
      recalc_tagihan($tid);
    }

    $db->commit();
  } catch (Throwable $e) { if ($db->inTransaction()) { $db->rollBack(); } throw $e; }
  log_action($me['username'], 'bayar_batal', $id);
  return ok();
}

// ------------------------------------------------------------
//  PENGGUNA & PENGATURAN
// ------------------------------------------------------------
function a_user_list(array $me): array {
  need_role($me, ['SUPERADMIN']);
  return ok(['items' => rows('SELECT id, username, nama, role, aktif, must_change, created_at FROM users ORDER BY username')]);
}
function a_user_save(array $me, array $p): array {
  need_role($me, ['SUPERADMIN']);
  $id = (int)($p['id'] ?? 0);
  $username = strtolower(s($p['username'] ?? ''));
  $nama = s($p['nama'] ?? ''); $role = strtoupper(s($p['role'] ?? 'ADMIN'));
  $pass = (string)($p['password'] ?? '');
  if (!preg_match('/^[a-z0-9._-]{3,40}$/', $username)) { return fail('Username 3-40 karakter (huruf kecil, angka, titik, strip, garis bawah).'); }
  if (!in_array($role, ['SUPERADMIN', 'ADMIN', 'VIEWER'], true)) { return fail('Peran tidak valid.'); }
  if (row('SELECT id FROM users WHERE username = ? AND id <> ?', [$username, $id])) { return fail('Username sudah dipakai.'); }
  $aktif = flag($p['aktif'] ?? null);
  if ($id > 0) {
    if ($id === (int)$me['id'] && ($aktif === 0 || $role !== 'SUPERADMIN')) { return fail('Anda tidak dapat menonaktifkan atau menurunkan peran akun sendiri.'); }
    q('UPDATE users SET username=?, nama=?, role=?, aktif=? WHERE id=?', [$username, $nama, $role, $aktif, $id]);
    if ($pass !== '') {
      if (strlen($pass) < 6) { return fail('Password minimal 6 karakter.'); }
      q('UPDATE users SET password_hash=?, must_change=1 WHERE id=?', [password_hash($pass, PASSWORD_DEFAULT), $id]);
    }
  } else {
    if (strlen($pass) < 6) { return fail('Password awal minimal 6 karakter.'); }
    q('INSERT INTO users(username, password_hash, nama, role, aktif, must_change, created_at) VALUES(?,?,?,?,?,1,?)',
      [$username, password_hash($pass, PASSWORD_DEFAULT), $nama, $role, $aktif, date('Y-m-d H:i:s')]);
    $id = (int)pdo()->lastInsertId();
  }
  log_action($me['username'], 'user_simpan', $username);
  return ok(['id' => $id]);
}
function a_user_reset(array $me, array $p): array {
  need_role($me, ['SUPERADMIN']);
  $id = (int)($p['id'] ?? 0);
  $temp = (string)random_int(100000, 999999);
  $st = q('UPDATE users SET password_hash = ?, must_change = 1 WHERE id = ?', [password_hash($temp, PASSWORD_DEFAULT), $id]);
  if ($st->rowCount() < 1) { return fail('Pengguna tidak ditemukan.'); }
  log_action($me['username'], 'user_reset', $id);
  return ok(['password_sementara' => $temp]);
}
function a_user_delete(array $me, array $p): array {
  need_role($me, ['SUPERADMIN']);
  $id = (int)($p['id'] ?? 0);
  if ($id === (int)$me['id']) { return fail('Anda tidak dapat menghapus akun sendiri.'); }
  q('DELETE FROM users WHERE id = ?', [$id]);
  log_action($me['username'], 'user_hapus', $id);
  return ok();
}
function a_setting_save(array $me, array $p): array {
  need_role($me, WRITERS);
  $allowed = ['nama_sekolah', 'alamat', 'telepon', 'kota', 'kepala', 'bendahara', 'tahun_ajaran'];
  foreach ($allowed as $k) {
    if (array_key_exists($k, $p)) {
      q('INSERT INTO settings(k, v) VALUES(?,?) ON DUPLICATE KEY UPDATE v = VALUES(v)', [$k, mb_substr(s($p[$k]), 0, 250)]);
    }
  }
  log_action($me['username'], 'setting_simpan');
  return ok(['settings' => settings_all()]);
}

// ------------------------------------------------------------
//  DISPATCH
// ------------------------------------------------------------
try {
  $body = json_decode((string)file_get_contents('php://input'), true);
  if (!is_array($body)) { $body = []; }
  $action = s($body['action'] ?? '');
  $p = is_array($body['payload'] ?? null) ? $body['payload'] : [];

  if ($action === 'ping') { out(ok(['app' => 'SPPku', 'time' => date('c')])); }
  ensure_schema_migrated();

  switch ($action) {
    case 'auth_login': out(a_auth_login($p));
    case 'auth_me': out(a_auth_me());
    case 'auth_logout': out(a_auth_logout());
  }

  $me = need_login();
  switch ($action) {
    case 'auth_change_password': out(a_auth_change_password($me, $p));
    case 'dash_summary': out(a_dash_summary());
    case 'kelas_list': out(a_kelas_list());
    case 'kelas_save': out(a_kelas_save($me, $p));
    case 'kelas_delete': out(a_kelas_delete($me, $p));
    case 'siswa_list': out(a_siswa_list($p));
    case 'siswa_search': out(a_siswa_search($p));
    case 'siswa_save': out(a_siswa_save($me, $p));
    case 'siswa_delete': out(a_siswa_delete($me, $p));
    case 'siswa_import': out(a_siswa_import($me, $p));
    case 'siswa_tagihan': out(a_siswa_tagihan($p));
    case 'biaya_list': out(a_biaya_list());
    case 'biaya_save': out(a_biaya_save($me, $p));
    case 'biaya_delete': out(a_biaya_delete($me, $p));
    case 'tagihan_list': out(a_tagihan_list($p));
    case 'tagihan_generate': out(a_tagihan_generate($me, $p));
    case 'tagihan_delete': out(a_tagihan_delete($me, $p));
    case 'tagihan_riwayat': out(a_tagihan_riwayat($p));
    case 'bayar_create': out(a_bayar_create($me, $p));
    case 'bayar_list': out(a_bayar_list($p));
    case 'bayar_export': out(a_bayar_export($p));
    case 'laporan_export': out(a_laporan_export($p));
    case 'bayar_get': out(a_bayar_get($p));
    case 'bayar_batal': out(a_bayar_batal($me, $p));
    case 'user_list': out(a_user_list($me));
    case 'user_save': out(a_user_save($me, $p));
    case 'user_reset': out(a_user_reset($me, $p));
    case 'user_delete': out(a_user_delete($me, $p));
    case 'setting_save': out(a_setting_save($me, $p));
  }
  out(fail('Aksi tidak dikenal: ' . $action));
} catch (AppError $e) {
  out(fail($e->getMessage()));
} catch (PDOException $e) {
  $msg = ((string)$e->getCode() === '23000')
    ? 'Data duplikat atau masih terpakai. Periksa NIS/nama yang harus unik.'
    : 'Terjadi kesalahan pada database.';
  if (!empty(cfg()['debug'])) { $msg .= ' [' . $e->getMessage() . ']'; }
  error_log('SPPku DB error: ' . $e->getMessage());
  out(fail($msg));
} catch (Throwable $e) {
  error_log('SPPku error: ' . $e->getMessage());
  out(fail(!empty(cfg()['debug']) ? $e->getMessage() : 'Terjadi kesalahan pada server.'));
}
