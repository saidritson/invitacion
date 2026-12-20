// Generador ligero de archivos .xlsx en el navegador (sin librerías externas ni CDN).
// Se usa únicamente como respaldo cuando la página se abre sin server.js (modo local).
(function (global) {
  const CRC_TABLE = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    }
    CRC_TABLE[i] = c >>> 0;
  }

  function crc32(bytes) {
    let crc = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) {
      crc = CRC_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
    }
    return (crc ^ 0xffffffff) >>> 0;
  }

  function u16(view, offset, value) {
    view.setUint16(offset, value & 0xffff, true);
  }

  function u32(view, offset, value) {
    view.setUint32(offset, value >>> 0, true);
  }

  function buildStoredZip(files) {
    const encoder = new TextEncoder();
    const localChunks = [];
    const centralChunks = [];
    let offset = 0;

    for (const file of files) {
      const nameBytes = encoder.encode(file.name);
      const dataBytes = encoder.encode(file.content);
      const checksum = crc32(dataBytes);

      const lh = new Uint8Array(30 + nameBytes.length);
      const lhv = new DataView(lh.buffer);
      u32(lhv, 0, 0x04034b50);
      u16(lhv, 4, 20);
      u16(lhv, 6, 0x0800);
      u16(lhv, 8, 0); // sin compresión (stored) — válido en Excel, Sheets y LibreOffice
      u16(lhv, 10, 0);
      u16(lhv, 12, 0x5421);
      u32(lhv, 14, checksum);
      u32(lhv, 18, dataBytes.length);
      u32(lhv, 22, dataBytes.length);
      u16(lhv, 26, nameBytes.length);
      u16(lhv, 28, 0);
      lh.set(nameBytes, 30);
      localChunks.push(lh, dataBytes);

      const ch = new Uint8Array(46 + nameBytes.length);
      const chv = new DataView(ch.buffer);
      u32(chv, 0, 0x02014b50);
      u16(chv, 4, 20);
      u16(chv, 6, 20);
      u16(chv, 8, 0x0800);
      u16(chv, 10, 0);
      u16(chv, 12, 0);
      u16(chv, 14, 0x5421);
      u32(chv, 16, checksum);
      u32(chv, 20, dataBytes.length);
      u32(chv, 24, dataBytes.length);
      u16(chv, 28, nameBytes.length);
      u16(chv, 30, 0);
      u16(chv, 32, 0);
      u16(chv, 34, 0);
      u16(chv, 36, 0);
      u32(chv, 38, 0);
      u32(chv, 42, offset);
      ch.set(nameBytes, 46);
      centralChunks.push(ch);

      offset += lh.length + dataBytes.length;
    }

    const centralSize = centralChunks.reduce((s, arr) => s + arr.length, 0);
    const eocd = new Uint8Array(22);
    const ev = new DataView(eocd.buffer);
    u32(ev, 0, 0x06054b50);
    u16(ev, 4, 0);
    u16(ev, 6, 0);
    u16(ev, 8, files.length);
    u16(ev, 10, files.length);
    u32(ev, 12, centralSize);
    u32(ev, 16, offset);
    u16(ev, 20, 0);

    return new Blob([...localChunks, ...centralChunks, eocd], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
    });
  }

  function esc(val) {
    return String(val ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function col(i) {
    let n = i + 1;
    let out = '';
    while (n > 0) {
      const rem = (n - 1) % 26;
      out = String.fromCharCode(65 + rem) + out;
      n = Math.floor((n - 1) / 26);
    }
    return out;
  }

  function cell(c, r, val) {
    const ref = `${col(c)}${r}`;
    if (typeof val === 'number' && Number.isFinite(val)) {
      return `<c r="${ref}"><v>${val}</v></c>`;
    }
    return `<c r="${ref}" t="inlineStr"><is><t>${esc(val)}</t></is></c>`;
  }

  global.downloadLocalXlsx = function downloadLocalXlsx(groups) {
    const rows = [
      ['#', 'Folio', 'Nombre Completo', 'Rol', 'Personas en Grupo', 'Integrantes del Grupo', 'Fecha y Hora', 'Nota']
    ];
    let counter = 0;

    (groups || []).forEach((g, idx) => {
      const names = Array.isArray(g.names) ? g.names : [];
      const joined = names.length > 1 ? names.join(', ') : 'Solo / Individual';
      const dateStr = g.createdAt ? new Date(g.createdAt).toLocaleString('es-MX') : '';
      names.forEach((name, pIdx) => {
        counter += 1;
        rows.push([
          counter,
          g.code || `C22-${String(idx + 1).padStart(3, '0')}`,
          name,
          pIdx === 0 ? 'Responsable' : 'Acompañante',
          names.length,
          joined,
          dateStr,
          g.note || ''
        ]);
      });
    });

    const sheetData = rows
      .map((r, rIdx) => `<row r="${rIdx + 1}">${r.map((v, cIdx) => cell(cIdx, rIdx + 1, v)).join('')}</row>`)
      .join('');

    const blob = buildStoredZip([
      {
        name: '[Content_Types].xml',
        content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
</Types>`
      },
      {
        name: '_rels/.rels',
        content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`
      },
      {
        name: 'xl/workbook.xml',
        content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets><sheet name="Confirmados" sheetId="1" r:id="rId1"/></sheets>
</workbook>`
      },
      {
        name: 'xl/_rels/workbook.xml.rels',
        content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
</Relationships>`
      },
      {
        name: 'xl/worksheets/sheet1.xml',
        content: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <cols>
    <col min="1" max="1" width="6" customWidth="1"/>
    <col min="2" max="2" width="12" customWidth="1"/>
    <col min="3" max="3" width="30" customWidth="1"/>
    <col min="4" max="4" width="15" customWidth="1"/>
    <col min="5" max="5" width="18" customWidth="1"/>
    <col min="6" max="6" width="40" customWidth="1"/>
    <col min="7" max="7" width="24" customWidth="1"/>
    <col min="8" max="8" width="28" customWidth="1"/>
  </cols>
  <sheetData>${sheetData}</sheetData>
</worksheet>`
      }
    ]);

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `confirmados_cumple22_${new Date().toISOString().slice(0, 10)}.xlsx`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
})(window);
