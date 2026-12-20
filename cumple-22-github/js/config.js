// Configuración principal de la invitación (edita estos datos cuando quieras)
window.INVITE_CONFIG = {
  titulo: 'Mi Cumple 22',
  subtitulo: 'Una noche para brindar, reír y celebrar juntos un año más.',
  edad: '22',
  // Si aún no tienes fecha/hora fija, puedes dejar el texto así o cambiarlo por ej. "Domingo 21 de Febrero"
  fecha: 'Fecha por confirmar',
  hora: 'Horario por confirmar',
  // Fecha y hora objetivo de la cuenta regresiva (21 de febrero de 2027, hora de Sonora UTC-7)
  fechaCuentaRegresiva: '2027-02-21T00:00:00-07:00',
  codigoVestimenta: 'Casual / Como te sientas cómodo',
  lugar: 'El Deshuesadero',
  ciudad: 'Ciudad Obregón, Sonora',
  mapsUrl: 'https://www.google.com/maps/search/?api=1&query=27.48306163535057,-109.94272132582653',
  maxPersonasPorGrupo: 15,

  // OPCIONAL: si subes la carpeta "public/" a GitHub Pages, Netlify o Vercel (sin correr node server.js),
  // pega aquí la URL de tu Web App de Google Apps Script (ver archivo google-apps-script.gs y README.md)
  // para que cada confirmación se agregue en tiempo real a tu Google Sheets / Excel en la nube.
  GOOGLE_SHEETS_WEBHOOK_URL: ''
};
