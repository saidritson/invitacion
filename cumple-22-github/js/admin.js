(function () {
  'use strict';

  const CONFIG = window.INVITE_CONFIG || {};
  const LOCAL_STORAGE_KEY = 'cumple22_confirmaciones_local_v1';

  let mode = 'local'; // 'server' | 'sheets' | 'local'
  let adminPin = sessionStorage.getItem('cumple22_admin_pin') || '';
  let confirmations = [];
  let viewMode = 'people'; // 'people' | 'groups'
  let eventSource = null;
  let lastAddedGroupId = null;

  const kpiPeople = document.getElementById('kpi-people');
  const kpiGroups = document.getElementById('kpi-groups');
  const kpiUpdated = document.getElementById('kpi-updated');
  const kpiMode = document.getElementById('kpi-mode');
  const kpiFile = document.getElementById('kpi-file');
  const searchInput = document.getElementById('search-input');
  const viewToggleBtn = document.getElementById('view-toggle-btn');
  const refreshBtn = document.getElementById('refresh-btn');
  const tableHead = document.getElementById('table-head');
  const tableBody = document.getElementById('table-body');
  const emptyState = document.getElementById('empty-state');
  const downloadBtn = document.getElementById('download-excel-btn');
  const adminLiveStatus = document.getElementById('admin-live-status');
  const excelLockedWarning = document.getElementById('excel-locked-warning');
  const pinCard = document.getElementById('pin-card');
  const pinForm = document.getElementById('pin-form');
  const pinInput = document.getElementById('pin-input');
  const pinError = document.getElementById('pin-error');
  const adminContent = document.getElementById('admin-content');
  const toastEl = document.getElementById('toast');

  let toastTimer = null;
  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('is-visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('is-visible'), 3000);
  }

  function popEl(el) {
    if (!el) return;
    el.classList.remove('counter-pop');
    void el.offsetWidth;
    el.classList.add('counter-pop');
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatDateShort(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso);
    return d.toLocaleString('es-MX', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true
    });
  }

  function getLocalData() {
    try {
      const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function setLocalData(list) {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(list));
  }

  let prevPeople = null;
  let prevGroups = null;

  function updateKPIs(stats) {
    const totalPeople = stats
      ? stats.totalPeople
      : confirmations.reduce((s, g) => s + (Array.isArray(g.names) ? g.names.length : 0), 0);
    const totalGroups = stats ? stats.totalGroups : confirmations.length;
    const last = stats ? stats.lastUpdated : (confirmations[0] ? confirmations[0].createdAt : null);

    kpiPeople.textContent = String(totalPeople);
    kpiGroups.textContent = String(totalGroups);
    kpiUpdated.textContent = last ? formatDateShort(last) : 'Sin registros';

    if (prevPeople !== null && prevPeople !== totalPeople) popEl(kpiPeople);
    if (prevGroups !== null && prevGroups !== totalGroups) popEl(kpiGroups);
    prevPeople = totalPeople;
    prevGroups = totalGroups;

    if (stats && typeof stats.excelLocked === 'boolean') {
      excelLockedWarning.classList.toggle('hidden', !stats.excelLocked);
    }
  }

  function renderTable() {
    const query = searchInput.value.trim().toLowerCase();
    const canDelete = mode === 'server' || mode === 'local';

    if (viewMode === 'people') {
      tableHead.innerHTML = `
        <tr>
          <th>#</th>
          <th>Folio</th>
          <th>Nombre completo</th>
          <th>Rol</th>
          <th>Grupo</th>
          <th>Fecha</th>
          <th>Nota</th>
          ${canDelete ? '<th>Acción</th>' : ''}
        </tr>
      `;

      const rows = [];
      confirmations.forEach((group) => {
        const names = Array.isArray(group.names) ? group.names : [];
        names.forEach((name, idx) => {
          rows.push({
            groupId: group.id,
            code: group.code || '—',
            name,
            role: idx === 0 ? 'Responsable' : 'Acompañante',
            groupSize: names.length,
            createdAt: group.createdAt,
            note: group.note || ''
          });
        });
      });

      const filtered = query
        ? rows.filter((r) =>
            r.name.toLowerCase().includes(query) ||
            r.code.toLowerCase().includes(query) ||
            r.note.toLowerCase().includes(query)
          )
        : rows;

      tableBody.innerHTML = '';
      if (filtered.length === 0) {
        emptyState.classList.remove('hidden');
        return;
      }
      emptyState.classList.add('hidden');

      filtered.forEach((row, i) => {
        const tr = document.createElement('tr');
        if (lastAddedGroupId && row.groupId === lastAddedGroupId) {
          tr.classList.add('row-new');
        }
        tr.innerHTML = `
          <td data-label="#">${i + 1}</td>
          <td data-label="Folio"><span class="tag">${escapeHtml(row.code)}</span></td>
          <td data-label="Nombre"><strong>${escapeHtml(row.name)}</strong></td>
          <td data-label="Rol"><span class="tag ${row.role === 'Responsable' ? '' : 'tag-secondary'}">${escapeHtml(row.role)}</span></td>
          <td data-label="Grupo">${row.groupSize} pers.</td>
          <td data-label="Fecha">${escapeHtml(formatDateShort(row.createdAt))}</td>
          <td data-label="Nota">${escapeHtml(row.note || '—')}</td>
          ${canDelete ? `
          <td data-label="">
            <button type="button" class="btn-danger-ghost" data-delete-id="${escapeHtml(row.groupId)}" title="Eliminar grupo completo">
              Eliminar grupo
            </button>
          </td>` : ''}
        `;
        tableBody.appendChild(tr);
      });
    } else {
      tableHead.innerHTML = `
        <tr>
          <th>Folio</th>
          <th>Integrantes</th>
          <th>Cantidad</th>
          <th>Dispositivo</th>
          <th>Fecha</th>
          <th>Nota</th>
          ${canDelete ? '<th>Acción</th>' : ''}
        </tr>
      `;

      const filtered = query
        ? confirmations.filter((g) => {
            const joined = (g.names || []).join(' ').toLowerCase();
            return (
              joined.includes(query) ||
              (g.code || '').toLowerCase().includes(query) ||
              (g.note || '').toLowerCase().includes(query)
            );
          })
        : confirmations;

      tableBody.innerHTML = '';
      if (filtered.length === 0) {
        emptyState.classList.remove('hidden');
        return;
      }
      emptyState.classList.add('hidden');

      filtered.forEach((g) => {
        const names = Array.isArray(g.names) ? g.names : [];
        const tr = document.createElement('tr');
        if (lastAddedGroupId && g.id === lastAddedGroupId) {
          tr.classList.add('row-new');
        }
        tr.innerHTML = `
          <td data-label="Folio"><span class="tag">${escapeHtml(g.code || '—')}</span></td>
          <td data-label="Integrantes">${names.map((n) => `<div>• <strong>${escapeHtml(n)}</strong></div>`).join('')}</td>
          <td data-label="Cantidad">${names.length}</td>
          <td data-label="Dispositivo">${escapeHtml(g.device || 'Web')}</td>
          <td data-label="Fecha">${escapeHtml(formatDateShort(g.createdAt))}</td>
          <td data-label="Nota">${escapeHtml(g.note || '—')}</td>
          ${canDelete ? `
          <td data-label="">
            <button type="button" class="btn-danger-ghost" data-delete-id="${escapeHtml(g.id)}">
              Eliminar
            </button>
          </td>` : ''}
        `;
        tableBody.appendChild(tr);
      });
    }

    if (lastAddedGroupId) {
      setTimeout(() => { lastAddedGroupId = null; }, 2000);
    }
  }

  tableBody.addEventListener('click', async (e) => {
    const btn = e.target.closest('button[data-delete-id]');
    if (!btn) return;
    const id = btn.dataset.deleteId;
    if (!confirm('¿Seguro que quieres eliminar este registro de la lista y del Excel?')) return;

    if (mode === 'server') {
      try {
        const headers = adminPin ? { 'X-Admin-Pin': adminPin } : {};
        const res = await fetch(`/api/confirmations/${encodeURIComponent(id)}`, {
          method: 'DELETE',
          headers
        });
        if (!res.ok) {
          showToast('No se pudo eliminar el registro');
          return;
        }
        const data = await res.json();
        confirmations = confirmations.filter((g) => g.id !== id);
        updateKPIs(data.stats);
        renderTable();
        showToast('Registro eliminado y Excel actualizado');
      } catch {
        showToast('Error de conexión al eliminar');
      }
    } else if (mode === 'local') {
      const updated = getLocalData().filter((g) => g.id !== id);
      setLocalData(updated);
      confirmations = [...updated].reverse();
      updateKPIs();
      renderTable();
      showToast('Registro eliminado de la lista local');
    }
  });

  searchInput.addEventListener('input', renderTable);

  viewToggleBtn.addEventListener('click', () => {
    viewMode = viewMode === 'people' ? 'groups' : 'people';
    viewToggleBtn.textContent = viewMode === 'people' ? 'Ver por grupo' : 'Ver por persona';
    renderTable();
  });

  refreshBtn.addEventListener('click', async () => {
    if (mode === 'sheets') {
      await loadSheetsData();
      showToast('Lista actualizada desde Google Sheets');
    } else if (mode === 'server') {
      await loadServerData();
      showToast('Lista actualizada');
    }
  });

  downloadBtn.addEventListener('click', () => {
    if (mode === 'server') {
      const query = adminPin ? `?pin=${encodeURIComponent(adminPin)}` : '';
      window.location.href = `/api/export-excel${query}`;
      showToast('Descargando Excel actualizado...');
      return;
    }

    const ordered = [...confirmations].reverse();
    if (typeof window.downloadLocalXlsx === 'function') {
      window.downloadLocalXlsx(ordered);
      showToast('Excel (.xlsx) generado y descargado');
    }
  });

  async function loadServerData() {
    const headers = adminPin ? { 'X-Admin-Pin': adminPin } : {};
    const res = await fetch('/api/confirmations', { headers, cache: 'no-store' });

    if (res.status === 401) {
      adminContent.classList.add('hidden');
      pinCard.classList.remove('hidden');
      return false;
    }

    if (!res.ok) throw new Error('SERVER_ERROR');

    const data = await res.json();
    pinCard.classList.add('hidden');
    adminContent.classList.remove('hidden');
    confirmations = Array.isArray(data.confirmations) ? data.confirmations : [];
    kpiMode.textContent = 'Servidor en vivo · Excel automático';
    kpiFile.textContent = data.stats.excelFile || 'data/confirmados_cumple22.xlsx';
    updateKPIs(data.stats);
    renderTable();
    connectSSE();
    return true;
  }

  async function loadSheetsData() {
    refreshBtn.classList.remove('hidden');
    const res = await fetch(`${CONFIG.GOOGLE_SHEETS_WEBHOOK_URL}?action=list`);
    if (!res.ok) throw new Error('SHEETS_ERROR');
    const data = await res.json();
    confirmations = Array.isArray(data.confirmations) ? data.confirmations : [];
    updateKPIs({
      totalPeople: data.totalPeople,
      totalGroups: data.totalGroups,
      lastUpdated: confirmations[0] ? confirmations[0].createdAt : null
    });
    renderTable();
  }

  function connectSSE() {
    if (typeof EventSource === 'undefined') return;
    if (eventSource) eventSource.close();
    eventSource = new EventSource('/api/events');

    eventSource.onopen = () => {
      adminLiveStatus.textContent = 'En vivo';
    };

    eventSource.addEventListener('confirmation', (ev) => {
      try {
        const { entry, stats } = JSON.parse(ev.data);
        if (entry && !confirmations.some((c) => c.id === entry.id)) {
          confirmations.unshift(entry);
          lastAddedGroupId = entry.id;
        }
        updateKPIs(stats);
        renderTable();
        showToast(`¡Nueva confirmación! ${entry.names.join(', ')}`);
      } catch {
        // ignore
      }
    });

    eventSource.addEventListener('deleted', (ev) => {
      try {
        const { id, stats } = JSON.parse(ev.data);
        confirmations = confirmations.filter((c) => c.id !== id);
        updateKPIs(stats);
        renderTable();
      } catch {
        // ignore
      }
    });

    eventSource.onerror = () => {
      adminLiveStatus.textContent = 'Reconectando...';
    };
  }

  pinForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    pinError.classList.add('hidden');
    adminPin = pinInput.value.trim();
    sessionStorage.setItem('cumple22_admin_pin', adminPin);
    try {
      const ok = await loadServerData();
      if (!ok) {
        pinError.textContent = 'PIN incorrecto. Intenta de nuevo.';
        pinError.classList.remove('hidden');
      }
    } catch {
      pinError.textContent = 'Error conectando al servidor.';
      pinError.classList.remove('hidden');
    }
  });

  function isStaticCloudHost() {
    const h = window.location.hostname || '';
    return /\.(github\.io|netlify\.app|vercel\.app|pages\.dev)$/i.test(h);
  }

  async function init() {
    if (CONFIG.GOOGLE_SHEETS_WEBHOOK_URL) {
      mode = 'sheets';
      kpiMode.textContent = 'Conectado a Google Sheets';
      kpiFile.textContent = 'Descarga el Excel aquí o en Drive';
      adminLiveStatus.textContent = 'Google Sheets';
      try {
        await loadSheetsData();
        return;
      } catch {
        emptyState.textContent = 'Las confirmaciones se están enviando a tu Google Sheets. Abre tu hoja en Drive para verlas y exportarlas a Excel.';
        emptyState.classList.remove('hidden');
      }
      return;
    }

    if (window.location.protocol.startsWith('http') && !isStaticCloudHost()) {
      try {
        const health = await fetch('/api/health', { cache: 'no-store' });
        if (health.ok) {
          mode = 'server';
          await loadServerData();
          return;
        }
      } catch {
        // fallback
      }
    }

    mode = 'local';
    kpiMode.textContent = 'Modo navegador (localStorage)';
    kpiFile.textContent = 'Descarga el Excel con el botón superior';
    adminLiveStatus.textContent = 'Local';
    const localList = getLocalData();
    confirmations = [...localList].reverse();
    updateKPIs();
    renderTable();
  }

  init();
})();
