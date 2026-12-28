const ZONA_LIMA = 'America/Lima';

export const obtenerFechaHoyLima = (now = new Date()): string => {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: ZONA_LIMA,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const valores = Object.fromEntries(partes.map(({ type, value }) => [type, value]));
  return `${valores.year}-${valores.month}-${valores.day}`;
};

export const parsearFechaFiscal = (value?: string | null): [number, number, number] | null => {
  if (!value) return null;
  let fechaDia = value;
  // pg puede serializar DATE como ISO timestamp. Normalizarlo expresamente
  // en Lima evita tratar una fecha fiscal como una hora UTC.
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fechaDia)) {
    if (!/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:\d{2})$/.test(fechaDia)) return null;
    const instante = new Date(fechaDia);
    if (Number.isNaN(instante.getTime())) return null;
    const partes = new Intl.DateTimeFormat('en-CA', {
      timeZone: ZONA_LIMA,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(instante);
    const valores = Object.fromEntries(partes.map(({ type, value: partValue }) => [type, partValue]));
    fechaDia = `${valores.year}-${valores.month}-${valores.day}`;
  }
  const [year, month, day] = fechaDia.split('-').map(Number);
  const validada = new Date(Date.UTC(year, month - 1, day));
  if (validada.getUTCFullYear() !== year || validada.getUTCMonth() + 1 !== month || validada.getUTCDate() !== day) return null;
  return [year, month, day];
};

export const fechaFiscalEsHoyLima = (fechaFiscal?: string | null, hoy = obtenerFechaHoyLima()): boolean => {
  const fiscal = parsearFechaFiscal(fechaFiscal);
  const actual = parsearFechaFiscal(hoy);
  return Boolean(fiscal && actual && fiscal.every((value, index) => value === actual[index]));
};

export const fechaFiscalEsAnteriorALima = (fechaFiscal?: string | null, hoy = obtenerFechaHoyLima()): boolean => {
  const fiscal = parsearFechaFiscal(fechaFiscal);
  const actual = parsearFechaFiscal(hoy);
  if (!fiscal || !actual) return false;
  for (let index = 0; index < fiscal.length; index += 1) {
    if (fiscal[index] !== actual[index]) return fiscal[index] < actual[index];
  }
  return false;
};

export const milisegundosHastaMedianocheLima = (now = new Date()): number => {
  const hoy = parsearFechaFiscal(obtenerFechaHoyLima(now));
  if (!hoy) return 60_000;
  // Lima permanece en UTC-05:00. Se agenda una única actualización al siguiente
  // inicio de día; el evento focus/visibility cubre suspensión del navegador.
  const siguienteInicioLima = Date.UTC(hoy[0], hoy[1] - 1, hoy[2] + 1, 5, 0, 0);
  return Math.max(1, siguienteInicioLima - now.getTime() + 100);
};

/**
 * Día AAAA-MM-DD en Lima. El servidor envía las fechas sin hora como texto y se respetan tal cual; un instante (con hora
 * y zona) se convierte a Lima. Así una fecha nunca retrocede ni avanza un día por la zona del servidor o de la computadora.
 */
export const fechaLima = (value: unknown): string => {
  if (!value) return '';
  const raw = value instanceof Date ? (Number.isNaN(value.getTime()) ? '' : value.toISOString()) : String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  // Así convertía el servidor una fecha sin hora; quedó guardada en solicitudes anteriores. Es ese día, no la noche del día previo.
  if (/^\d{4}-\d{2}-\d{2}T00:00:00\.000Z$/.test(raw)) return raw.slice(0, 10);
  // Fecha con hora pero sin zona: ya es la hora local que se registró.
  if (/^\d{4}-\d{2}-\d{2}[T ]/.test(raw) && !/(?:Z|[+-]\d{2}(?::?\d{2})?)$/.test(raw)) return raw.slice(0, 10);
  const date = new Date(raw);
  return Number.isNaN(date.getTime()) ? '' : obtenerFechaHoyLima(date);
};

/** La misma fecha para mostrar en pantalla: DD/MM/AAAA. */
export const mostrarFechaLima = (value: unknown): string => fechaLima(value).split('-').reverse().join('/');

/** Serial Excel 1900, para que la celda sea una fecha real y filtrable. */
export const fechaExcel = (value: unknown): number | '' => {
  const date = fechaLima(value);
  if (!date) return '';
  const [year, month, day] = date.split('-').map(Number);
  return Math.floor((Date.UTC(year, month - 1, day) - Date.UTC(1899, 11, 30)) / 86_400_000);
};
