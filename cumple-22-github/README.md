# Invitación Cumple 22 · El Deshuesadero

Página web responsiva con animaciones (celular, tablet y PC) lista para subir directamente a **GitHub Pages** (o **Netlify Drop** / **Vercel** / **Cloudflare Pages**).

## Cómo subirla a GitHub en 2 minutos

1. Entra a https://github.com/new y crea un repositorio nuevo (por ejemplo: `cumple-22`), déjalo en **Public**.
2. Dentro del repositorio, haz clic en **uploading an existing file**.
3. Arrastra **todo el contenido** de esta carpeta (`index.html`, `admin.html`, `css/`, `js/`, `favicon.svg`, `manifest.json`, `_headers`, `.nojekyll`, `google-apps-script.gs`, `README.md`) y presiona **Commit changes**.
4. Ve a **Settings → Pages**:
   - En **Source** elige **Deploy from a branch**.
   - En **Branch** selecciona **`main`** y **`/ (root)`**, luego haz clic en **Save**.
5. En ~1 minuto te aparecerá tu enlace público:
   `https://TU_USUARIO.github.io/cumple-22/`

> **Tip:** También puedes arrastrar esta misma carpeta a https://app.netlify.com/drop y te da el link en segundos.

---

## Editar tu fecha y hora

Abre `js/config.js` (puedes editarlo directo en GitHub con el ícono del lápiz ✏️) y cambia:

```js
fecha: 'Sábado 26 de Diciembre',
hora: '8:30 PM',
```

---

## Conectar tu Excel en tiempo real (Google Sheets)

Para que las confirmaciones de **todos tus invitados desde cualquier celular** se junten en tiempo real en una sola hoja (exportable a `.xlsx`):

1. Crea una hoja nueva en https://sheets.new.
2. Ve a **Extensiones → Apps Script**.
3. Borra el código que aparece y pega todo el archivo `google-apps-script.gs`.
4. Haz clic en **Implementar → Nueva implementación → Aplicación web**:
   - **Ejecutar como:** Yo
   - **Quién tiene acceso:** Cualquier usuario
5. Copia la URL que termina en `/exec`.
6. Pégala en `js/config.js` dentro de `GOOGLE_SHEETS_WEBHOOK_URL`:
   ```js
   GOOGLE_SHEETS_WEBHOOK_URL: 'https://script.google.com/macros/s/TU_ID/exec'
   ```
7. Guarda (Commit changes). ¡Listo! Cada persona que confirme aparecerá al instante en tu hoja de cálculo y también en `admin.html`, donde podrás bajar el archivo **Excel (`.xlsx`)** con un clic.
