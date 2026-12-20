/**
 * OPCIONAL — Conectar la invitación a Google Sheets en tiempo real
 * Úsalo cuando subas la carpeta "public/" a Netlify, Vercel, Cloudflare Pages o GitHub Pages
 * (para que tus invitados confirmen desde cualquier lugar sin tener tu PC prendida).
 *
 * Pasos:
 * 1. Crea una hoja nueva en Google Sheets.
 * 2. Ve a Extensiones -> Apps Script.
 * 3. Borra el código de ejemplo y pega TODO este archivo.
 * 4. Haz clic en "Implementar" -> "Nueva implementación" -> tipo "Aplicación web".
 *    - Ejecutar como: Yo
 *    - Quién tiene acceso: Cualquier usuario
 * 5. Copia la URL terminada en /exec y pégala en:
 *    public/js/config.js -> GOOGLE_SHEETS_WEBHOOK_URL: 'https://script.google.com/...'
 * 6. Para bajarla como Excel cuando quieras: Archivo -> Descargar -> Microsoft Excel (.xlsx)
 *    o directamente desde el botón "Descargar Excel (.xlsx)" en admin.html.
 */

const SHEET_NAME = 'Confirmados';

function getOrCreateSheet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
  }
  if (sheet.getLastRow() === 0) {
    sheet.appendRow([
      'Folio',
      'Nombre Completo',
      'Rol en Grupo',
      'Personas en Grupo',
      'Integrantes del Grupo',
      'Fecha y Hora',
      'Nota / Comentario',
      'Dispositivo'
    ]);
    sheet.getRange(1, 1, 1, 8).setFontWeight('bold');
  }
  return sheet;
}

function buildGroupedConfirmations(sheet) {
  const values = sheet.getDataRange().getValues();
  const dataRows = values.slice(1).filter((r) => String(r[1] || '').trim() !== '');
  const groupMap = new Map();

  dataRows.forEach((row, idx) => {
    const code = String(row[0] || `C22-${idx + 1}`);
    const name = String(row[1] || '').trim();
    const dateVal = row[5];
    const isoDate = dateVal instanceof Date ? dateVal.toISOString() : String(dateVal || '');
    const note = String(row[6] || '');
    const device = String(row[7] || 'Web');

    if (!groupMap.has(code)) {
      groupMap.set(code, {
        id: code,
        code,
        names: [],
        note,
        device,
        createdAt: isoDate
      });
    }
    groupMap.get(code).names.push(name);
  });

  const list = Array.from(groupMap.values()).reverse();
  return {
    totalPeople: dataRows.length,
    totalGroups: groupMap.size,
    confirmations: list
  };
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const data = JSON.parse(e.postData.contents);
    const sheet = getOrCreateSheet();
    const names = Array.isArray(data.names) ? data.names : [];
    const code = data.code || `C22-${Math.floor(100 + Math.random() * 900)}`;
    const companions = names.length > 1 ? names.join(', ') : 'Solo / Individual';
    const dateStr = new Date().toLocaleString('es-MX', { timeZone: 'America/Hermosillo' });

    names.forEach((name, idx) => {
      sheet.appendRow([
        code,
        String(name).trim(),
        idx === 0 ? 'Responsable' : 'Acompañante',
        names.length,
        companions,
        dateStr,
        data.note || '',
        data.device || 'Web'
      ]);
    });

    return ContentService
      .createTextOutput(JSON.stringify({ ok: true, code }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ ok: false, error: err.message }))
      .setMimeType(ContentService.MimeType.JSON);
  } finally {
    lock.releaseLock();
  }
}

function doGet(e) {
  const action = (e && e.parameter && e.parameter.action) || 'stats';
  const sheet = getOrCreateSheet();
  const payload = buildGroupedConfirmations(sheet);

  if (action === 'list') {
    return ContentService
      .createTextOutput(JSON.stringify({ ok: true, ...payload }))
      .setMimeType(ContentService.MimeType.JSON);
  }

  return ContentService
    .createTextOutput(JSON.stringify({
      ok: true,
      totalPeople: payload.totalPeople,
      totalGroups: payload.totalGroups
    }))
    .setMimeType(ContentService.MimeType.JSON);
}
