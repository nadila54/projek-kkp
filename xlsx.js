/* ============================================================
   Pembaca & Penulis file Excel (.xlsx) dan CSV di browser (tanpa library)
   Mendukung multi-sheet, merged cells, format Rupiah, dan styling profesional
   ============================================================ */
(function (root) {
  'use strict';

  async function inflateRaw(bytes) {
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('Browser Anda terlalu lama untuk membaca .xlsx. Gunakan Chrome/Edge/Firefox terbaru, atau simpan file sebagai CSV.');
    }
    const ds = new DecompressionStream('deflate-raw');
    const stream = new Blob([bytes]).stream().pipeThrough(ds);
    return new Uint8Array(await new Response(stream).arrayBuffer());
  }

  async function unzip(buf) {
    const u8 = new Uint8Array(buf), dv = new DataView(buf);
    let eocd = -1;
    for (let i = u8.length - 22; i >= Math.max(0, u8.length - 66000); i--) {
      if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error('File bukan .xlsx yang valid.');
    const count = dv.getUint16(eocd + 10, true);
    let p = dv.getUint32(eocd + 16, true);
    const files = {};
    const dec = new TextDecoder('utf-8');
    for (let n = 0; n < count; n++) {
      if (dv.getUint32(p, true) !== 0x02014b50) break;
      const method = dv.getUint16(p + 10, true);
      const csize = dv.getUint32(p + 20, true);
      const nlen = dv.getUint16(p + 28, true), elen = dv.getUint16(p + 30, true), clen = dv.getUint16(p + 32, true);
      const lho = dv.getUint32(p + 42, true);
      const name = dec.decode(u8.subarray(p + 46, p + 46 + nlen));
      p += 46 + nlen + elen + clen;
      const lnlen = dv.getUint16(lho + 26, true), lelen = dv.getUint16(lho + 28, true);
      const start = lho + 30 + lnlen + lelen;
      files[name] = { method, data: u8.subarray(start, start + csize) };
    }
    return {
      async text(name) {
        const f = files[name]; if (!f) return null;
        const raw = f.method === 0 ? f.data : await inflateRaw(f.data);
        return dec.decode(raw);
      },
      names: Object.keys(files)
    };
  }

  function colIndex(ref) {
    const m = /^([A-Z]+)/i.exec(ref); if (!m) return 0;
    let n = 0; for (const ch of m[1].toUpperCase()) n = n * 26 + (ch.charCodeAt(0) - 64);
    return n - 1;
  }
  function xml(text) { return new DOMParser().parseFromString(text, 'application/xml'); }
  function textOf(node) {
    let s = '';
    node.querySelectorAll('t').forEach(t => {
      if (t.parentElement && t.parentElement.tagName === 'rPh') return;
      s += t.textContent;
    });
    return s;
  }

  async function readXlsx(buf) {
    const z = await unzip(buf);
    const shared = [];
    const ssText = await z.text('xl/sharedStrings.xml');
    if (ssText) xml(ssText).querySelectorAll('si').forEach(si => shared.push(textOf(si)));
    let sheetPath = 'xl/worksheets/sheet1.xml';
    const wb = await z.text('xl/workbook.xml'), rels = await z.text('xl/_rels/workbook.xml.rels');
    if (wb && rels) {
      const first = xml(wb).querySelector('sheets > sheet, sheet');
      if (first) {
        const rid = first.getAttribute('r:id') || first.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
        const rel = Array.from(xml(rels).querySelectorAll('Relationship')).find(r => r.getAttribute('Id') === rid);
        if (rel) {
          let t = rel.getAttribute('Target') || '';
          t = t.replace(/^\//, '');
          sheetPath = t.startsWith('xl/') ? t : 'xl/' + t;
        }
      }
    }
    let sheetText = await z.text(sheetPath);
    if (!sheetText) {
      const alt = z.names.find(n => /^xl\/worksheets\/sheet\d+\.xml$/.test(n));
      if (alt) sheetText = await z.text(alt);
    }
    if (!sheetText) throw new Error('Lembar kerja pertama tidak ditemukan di file Excel.');
    const doc = xml(sheetText);
    const out = [];
    doc.querySelectorAll('sheetData > row, row').forEach(rowEl => {
      const r = [];
      rowEl.querySelectorAll('c').forEach(c => {
        const ref = c.getAttribute('r') || '';
        const idx = ref ? colIndex(ref) : r.length;
        const t = c.getAttribute('t');
        let v = '';
        if (t === 'inlineStr') { const is = c.querySelector('is'); v = is ? textOf(is) : ''; }
        else {
          const ve = c.querySelector('v'); const raw = ve ? ve.textContent : '';
          if (t === 's') v = shared[parseInt(raw, 10)] ?? '';
          else if (t === 'b') v = raw === '1' ? 'TRUE' : 'FALSE';
          else v = raw;
        }
        while (r.length < idx) r.push('');
        r[idx] = String(v).trim();
      });
      const ri = parseInt(rowEl.getAttribute('r') || '0', 10);
      if (ri > 0) { while (out.length < ri - 1) out.push([]); out[ri - 1] = r; } else out.push(r);
    });
    return out;
  }

  function readCsv(text) {
    text = text.replace(/^\uFEFF/, '');
    const first = text.split(/\r?\n/, 1)[0] || '';
    const counts = { ',': 0, ';': 0, '\t': 0 };
    let inq = false;
    for (const ch of first) { if (ch === '"') inq = !inq; else if (!inq && counts[ch] !== undefined) counts[ch]++; }
    const delim = Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0];
    const rows = []; let row = [], cur = '', q = false;
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (q) {
        if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; }
        else cur += ch;
      } else if (ch === '"') q = true;
      else if (ch === delim) { row.push(cur.trim()); cur = ''; }
      else if (ch === '\n') { row.push(cur.trim()); rows.push(row); row = []; cur = ''; }
      else if (ch !== '\r') cur += ch;
    }
    if (cur !== '' || row.length) { row.push(cur.trim()); rows.push(row); }
    return rows;
  }

  async function readFile(file) {
    const name = (file.name || '').toLowerCase();
    if (name.endsWith('.xlsx') || name.endsWith('.xlsm')) return readXlsx(await file.arrayBuffer());
    if (name.endsWith('.csv') || name.endsWith('.txt') || name.endsWith('.tsv')) return readCsv(await file.text());
    if (name.endsWith('.xls')) throw new Error('Format .xls (Excel lama) belum didukung. Buka di Excel lalu "Simpan Sebagai" .xlsx atau .csv.');
    throw new Error('Format file tidak didukung. Gunakan .xlsx atau .csv.');
  }

  // Normalisasi header -> kunci standar
  const HEADER_MAP = [
    ['nis', /^(nis|nisn|no\.?\s*induk|nomor\s*induk|no\.?\s*induk\s*siswa)/i],
    ['nama', /^(nama(\s*lengkap|\s*siswa|\s*peserta\s*didik)?|nama\s*santri)$/i],
    ['kelas', /^(kelas|rombel|rombongan\s*belajar)/i],
    ['jk', /^(jk|l\/p|jenis\s*kelamin|gender|kelamin)/i],
    ['nama_ortu', /(orang\s*tua|ortu|wali|ayah|ibu)/i],
    ['hp_ortu', /^(no\.?\s*)?(hp|telp|telepon|wa|whatsapp|no\.?\s*hp|kontak)/i],
  ];
  function mapRows(matrix) {
    let hi = -1;
    for (let i = 0; i < Math.min(10, matrix.length); i++) {
      if ((matrix[i] || []).some(c => /^nama/i.test(String(c).trim()))) { hi = i; break; }
    }
    let cols = {};
    if (hi >= 0) {
      matrix[hi].forEach((h, ci) => {
        const hh = String(h).trim();
        for (const [key, re] of HEADER_MAP) { if (cols[key] === undefined && re.test(hh)) { cols[key] = ci; break; } }
      });
    } else {
      cols = { nis: 0, nama: 1, kelas: 2, jk: 3, nama_ortu: 4, hp_ortu: 5 }; hi = -1;
    }
    const rows = [];
    for (let i = hi + 1; i < matrix.length; i++) {
      const r = matrix[i] || [];
      if (!r.some(c => String(c).trim() !== '')) continue;
      const get = k => (cols[k] === undefined ? '' : String(r[cols[k]] ?? '').trim());
      rows.push({ baris: i + 1, nis: get('nis'), nama: get('nama'), kelas: get('kelas'), jk: get('jk'), nama_ortu: get('nama_ortu'), hp_ortu: get('hp_ortu') });
    }
    return { rows, cols, headerFound: hi >= 0 };
  }

  // ---------------- penulis .xlsx multi-sheet profesional (zip tanpa kompresi) ----------------
  const CRC_T = (() => { const t = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(u8) { let c = 0xFFFFFFFF; for (let i = 0; i < u8.length; i++) c = CRC_T[(c ^ u8[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  function colName(i) { let s = ''; i++; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }
  function xesc(v) { return String(v).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, ''); }
  function cleanSheetName(name, fallback) {
    const cleaned = String(name || fallback || 'Sheet1').replace(/[:\\/?*\[\]]/g, ' ').trim();
    return (cleaned || fallback || 'Sheet1').slice(0, 31);
  }

  // Indeks style pada xl/styles.xml:
  // 0: Normal
  // 1: Header utama (hijau tua, teks putih bold, center, border)
  // 2: Subheader / grup (hijau muda #D0EEE0, teks hijau gelap bold, center, border)
  // 3: Judul laporan (Calibri 14 bold, hijau gelap)
  // 4: Subjudul / keterangan filter (Calibri 10 italic, abu hijau)
  // 5: Data teks kiri (border)
  // 6: Data teks tengah (border)
  // 7: Data Rupiah kanan ("Rp "#,##0, border)
  // 8: Baris Total label (bold, fill #E8F6EF, border atas/bawah)
  // 9: Baris Total Rupiah ("Rp "#,##0, bold, fill #E8F6EF, border atas/bawah)
  // 10: Status LUNAS (hijau bold, fill #E8F6EF, center, border)
  // 11: Status CICILAN (amber bold, fill #FFF5E0, center, border)
  // 12: Status BELUM BAYAR (merah bold, fill #FDECEB, center, border)
  // 13: Angka bulat tengah (border)
  // 14: Zebra Data teks kiri (fill #F5FBF8, border)
  // 15: Zebra Data teks tengah (fill #F5FBF8, border)
  // 16: Zebra Data Rupiah kanan (fill #F5FBF8, border)
  const STYLES_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <numFmts count="1">
    <numFmt numFmtId="164" formatCode="&quot;Rp &quot;#,##0"/>
  </numFmts>
  <fonts count="8">
    <font><sz val="11"/><color rgb="FF16332A"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FF0F5F4B"/><name val="Calibri"/></font>
    <font><b/><sz val="14"/><color rgb="FF0F5F4B"/><name val="Calibri"/></font>
    <font><i/><sz val="10"/><color rgb="FF5B7A6E"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FF128A4E"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FFB06F0B"/><name val="Calibri"/></font>
    <font><b/><sz val="10"/><color rgb="FFC2362E"/><name val="Calibri"/></font>
  </fonts>
  <fills count="8">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF1A9A7B"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFD0EEE0"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFE8F6EF"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF5FBF8"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFFF5E0"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFDECEB"/></patternFill></fill>
  </fills>
  <borders count="3">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left style="thin"><color rgb="FFCFE6DC"/></left>
      <right style="thin"><color rgb="FFCFE6DC"/></right>
      <top style="thin"><color rgb="FFCFE6DC"/></top>
      <bottom style="thin"><color rgb="FFCFE6DC"/></bottom>
      <diagonal/>
    </border>
    <border>
      <left style="thin"><color rgb="FFCFE6DC"/></left>
      <right style="thin"><color rgb="FFCFE6DC"/></right>
      <top style="thin"><color rgb="FF1A9A7B"/></top>
      <bottom style="medium"><color rgb="FF1A9A7B"/></bottom>
      <diagonal/>
    </border>
  </borders>
  <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
  <cellXfs count="17">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="2" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="3" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>
    <xf numFmtId="0" fontId="4" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="0" fontId="2" fillId="4" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>
    <xf numFmtId="164" fontId="2" fillId="4" borderId="2" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="0" fontId="5" fillId="4" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="6" fillId="6" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="7" fillId="7" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="5" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="164" fontId="0" fillId="5" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
  </cellXfs>
  <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

  function estimateCellLen(val, style) {
    if (val === null || val === undefined || val === '') return 0;
    if (typeof val === 'number' && isFinite(val)) {
      const formatted = Math.round(val).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
      if (style === 7 || style === 9 || style === 16) return formatted.length + 5; // "Rp " + angka + margin
      return formatted.length + 2;
    }
    return String(val).length + 3;
  }

  function buildWorksheetXml(sheet) {
    const rows = sheet.rows || [];
    const merges = sheet.merges || []; // [{ r1, c1, r2, c2 }] (0-based)
    const freezeRows = Number(sheet.freezeRows ?? 1);
    const rowHeights = sheet.rowHeights || {};
    const minWidths = sheet.minWidths || {};

    // Catat sel yang menjadi bagian dari horizontal merge (>1 kolom) agar lebar kolom tidak melar ke kolom A
    const hMergedCells = new Set();
    merges.forEach(m => {
      if (m.c2 > m.c1) {
        for (let r = m.r1; r <= m.r2; r++) {
          for (let c = m.c1; c <= m.c2; c++) hMergedCells.add(`${r}:${c}`);
        }
      }
    });

    const maxLen = [];
    const sheetRows = rows.map((r, ri) => {
      const cells = r.map((cell, ci) => {
        const isObj = cell !== null && typeof cell === 'object' && !Array.isArray(cell);
        const v = isObj ? cell.v : cell;
        const s = isObj && cell.s !== undefined ? cell.s : (ri === 0 && !sheet.noDefaultHeaderStyle ? 1 : 0);
        const ref = colName(ci) + (ri + 1);

        if (!hMergedCells.has(`${ri}:${ci}`)) {
          const est = estimateCellLen(v, s);
          maxLen[ci] = Math.max(maxLen[ci] || 8, Math.min(44, est));
        }

        const sAttr = s ? ` s="${s}"` : '';
        if (typeof v === 'number' && isFinite(v)) {
          return `<c r="${ref}"${sAttr}><v>${v}</v></c>`;
        }
        return `<c r="${ref}" t="inlineStr"${sAttr}><is><t xml:space="preserve">${xesc(v ?? '')}</t></is></c>`;
      }).join('');
      const ht = rowHeights[ri];
      const htAttr = ht ? ` ht="${ht}" customHeight="1"` : '';
      return `<row r="${ri + 1}"${htAttr}>${cells}</row>`;
    }).join('');

    // Pastikan kolom dari horizontal merge (mis. judul kolom biaya 3 subkolom) juga cukup lebar
    merges.forEach(m => {
      if (m.c2 > m.c1 && m.r1 >= 2) {
        const cell = (rows[m.r1] || [])[m.c1];
        const v = cell && typeof cell === 'object' ? cell.v : cell;
        const needed = estimateCellLen(v, 1);
        let curSum = 0;
        for (let c = m.c1; c <= m.c2; c++) curSum += (maxLen[c] || 10);
        if (needed > curSum) {
          const extra = Math.ceil((needed - curSum) / (m.c2 - m.c1 + 1));
          for (let c = m.c1; c <= m.c2; c++) maxLen[c] = Math.max(maxLen[c] || 10, (maxLen[c] || 10) + extra);
        }
      }
    });

    Object.keys(minWidths).forEach(ci => {
      const idx = Number(ci);
      maxLen[idx] = Math.max(maxLen[idx] || 8, minWidths[ci]);
    });

    const colsXml = maxLen.length
      ? '<cols>' + maxLen.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${Math.max(6, w)}" customWidth="1"/>`).join('') + '</cols>'
      : '';

    const viewsXml = freezeRows > 0
      ? `<sheetViews><sheetView workbookViewId="0"><pane ySplit="${freezeRows}" topLeftCell="A${freezeRows + 1}" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>`
      : '<sheetViews><sheetView workbookViewId="0"/></sheetViews>';

    const mergeXml = merges.length
      ? `<mergeCells count="${merges.length}">` + merges.map(m => `<mergeCell ref="${colName(m.c1)}${m.r1 + 1}:${colName(m.c2)}${m.r2 + 1}"/>`).join('') + '</mergeCells>'
      : '';

    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${viewsXml}${colsXml}<sheetData>${sheetRows}</sheetData>${mergeXml}</worksheet>`;
  }

  function buildWorkbook(sheets) {
    const list = (sheets && sheets.length ? sheets : [{ name: 'Sheet1', rows: [] }]).map((sh, i) => ({
      ...sh,
      safeName: cleanSheetName(sh.name, `Sheet${i + 1}`),
    }));

    const enc = new TextEncoder();
    const overrideSheets = list.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('');
    const wbSheets = list.map((sh, i) => `<sheet name="${xesc(sh.safeName)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('');
    const wbRels = list.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')
      + `<Relationship Id="rId${list.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>`;

    const files = {
      '[Content_Types].xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${overrideSheets}<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
      '_rels/.rels': '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
      'xl/workbook.xml': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${wbSheets}</sheets></workbook>`,
      'xl/_rels/workbook.xml.rels': `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${wbRels}</Relationships>`,
      'xl/styles.xml': STYLES_XML,
    };

    list.forEach((sh, i) => {
      files[`xl/worksheets/sheet${i + 1}.xml`] = buildWorksheetXml(sh);
    });

    const parts = []; const central = []; let offset = 0;
    const u32 = n => [n & 255, (n >>> 8) & 255, (n >>> 16) & 255, (n >>> 24) & 255];
    const u16 = n => [n & 255, (n >>> 8) & 255];
    for (const name of Object.keys(files)) {
      const nb = enc.encode(name), data = enc.encode(files[name]), crc = crc32(data);
      const local = new Uint8Array([0x50, 0x4b, 3, 4, 20, 0, 0, 8, 0, 0, 0, 0, 0x21, 0, ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(nb.length), 0, 0]);
      parts.push(local, nb, data);
      central.push(new Uint8Array([0x50, 0x4b, 1, 2, 20, 0, 20, 0, 0, 8, 0, 0, 0, 0, 0x21, 0, ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(nb.length), 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, ...u32(offset)]), nb);
      offset += local.length + nb.length + data.length;
    }
    const cdSize = central.reduce((a, b) => a + b.length, 0), n = Object.keys(files).length;
    const eocd = new Uint8Array([0x50, 0x4b, 5, 6, 0, 0, 0, 0, ...u16(n), ...u16(n), ...u32(cdSize), ...u32(offset), 0, 0]);
    return new Blob([...parts, ...central, eocd], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  }

  function buildXlsx(rows, sheetName) {
    return buildWorkbook([{ name: sheetName || 'Sheet1', rows, freezeRows: 1 }]);
  }

  const api = { readFile, readXlsx, readCsv, mapRows, buildXlsx, buildWorkbook };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.XlsxKit = api;
})(typeof window !== 'undefined' ? window : globalThis);
