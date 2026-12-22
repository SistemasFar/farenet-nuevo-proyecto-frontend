/** Fecha de hoy en Lima (AAAA-MM-DD). Evita que un archivo descargado de noche salga con la fecha del día siguiente. */
export const fechaArchivoLima = (fecha = new Date()) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' }).format(fecha);

const limpiar = (valor: unknown) => String(valor ?? '')
  .normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '')
  .replace(/[^A-Za-z0-9_-]+/g, '-')
  .replace(/-{2,}/g, '-')
  .replace(/^[-_]+|[-_]+$/g, '');

/** Une las partes con valor (reporte, sede, período, filtros) en un nombre de archivo válido, sin extensión. */
export const nombreArchivo = (...partes: unknown[]) => partes.map(limpiar).filter(Boolean).join('_') || 'Exportacion_FAREGAS';

export const periodoArchivo = (desde?: string | null, hasta?: string | null) => {
  if (desde && hasta) return desde === hasta ? desde : `${desde}_a_${hasta}`;
  if (desde) return `desde_${desde}`;
  return hasta ? `hasta_${hasta}` : '';
};

/** Nombre que el backend asignó al documento con su número real. */
export const nombreDesdeEncabezado = (encabezado: string | null | undefined): string | null =>
  /filename="?([^";]+)"?/i.exec(encabezado || '')?.[1]?.trim() || null;

/** El backend manda el nombre dentro del propio archivo; `respaldo` solo se usa si no llegó. */
export const nombreDescargado = (blob: Blob, respaldo: string) =>
  typeof File !== 'undefined' && blob instanceof File && blob.name ? blob.name : respaldo;
