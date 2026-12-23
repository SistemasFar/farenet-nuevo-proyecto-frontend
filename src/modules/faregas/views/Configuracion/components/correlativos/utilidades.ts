import { useCallback, useEffect, useState } from 'react';
import Swal from 'sweetalert2';
import { periodoArchivo } from '../../../../utils/nombre-archivo';
import { MIXTO, type CatalogoCorrelativos, type FiltrosCorrelativos, type Movimiento, type Nivel, type Recurso } from '../../../../services/faregas-correlativos-sede.api';

export interface PanelProps {
  catalogo: CatalogoCorrelativos;
  plantaKey: string;
  /** Serie que se resalta al llegar desde un aviso. */
  destacar?: string | null;
  /** Cambia después de cada registro para volver a consultar. */
  version: number;
  refrescar: () => void;
  /** Disponibilidad: al elegir una fila, filtra el Kardex de la misma pantalla por ese código DG. */
  seleccionar?: (serie: string, desplazar?: boolean) => void;
  /** Kardex: código DG con el que se abre filtrado. */
  serieInicial?: string | null;
}

export const campo = 'w-full rounded-lg border border-slate-300 p-2 text-sm font-semibold focus:border-[#052A79] focus:outline-none disabled:bg-slate-100 disabled:text-slate-500';
export const botonPrimario = 'flex items-center justify-center gap-2 rounded-lg bg-[#052A79] px-4 py-2 text-sm font-bold text-white hover:bg-blue-800 disabled:opacity-50';
export const botonSecundario = 'flex items-center justify-center gap-2 rounded-lg border border-[#052A79] bg-white px-4 py-2 text-sm font-bold text-[#052A79] hover:bg-blue-50 disabled:opacity-50';
export const botonPeligro = 'rounded-lg bg-red-600 px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-red-700 disabled:opacity-50';
export { botonIcono, botonIconoRojo } from '../../../components/botones-accion';

export const CLASES_NIVEL: Record<Nivel, { punto: string; texto: string; etiqueta: string; fila: string }> = {
  VERDE: { punto: 'bg-green-500', texto: 'text-green-800', etiqueta: 'Disponible', fila: 'bg-green-50 hover:bg-green-100' },
  AMBAR: { punto: 'bg-amber-500', texto: 'text-amber-800', etiqueta: 'Stock bajo', fila: 'bg-amber-50 hover:bg-amber-100' },
  ROJO: { punto: 'bg-red-500', texto: 'text-red-800', etiqueta: 'Crítico', fila: 'bg-red-50 hover:bg-red-100' },
};

export const mensajeError = (error: unknown) => (error instanceof Error && error.message ? error.message : 'No se pudo completar la operación.');
export const codigoError = (error: unknown) => (error as { codigo?: string } | null)?.codigo;
export const hoy = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Lima' }).format(new Date());
export const fechaCorta = (valor: string | null) => (valor ? valor.slice(0, 10).split('-').reverse().join('/') : '-');
export const fechaHora = (valor: string) => new Date(valor).toLocaleString('es-PE', { timeZone: 'America/Lima', dateStyle: 'short', timeStyle: 'short' });
export const nombreSerie = (serie: string, nombre?: string | null) => (serie === MIXTO ? 'Mixto histórico' : `DG-${serie}${nombre ? ` ${nombre}` : ''}`);

export const pedirMotivo = async (title: string, text: string, confirmButtonText: string) => {
  const r = await Swal.fire({
    title, text, icon: 'warning', input: 'textarea', inputLabel: 'Motivo', inputAttributes: { maxlength: '500' },
    inputValidator: (valor) => (valor?.trim() ? null : 'Indica el motivo.'),
    showCancelButton: true, confirmButtonText, cancelButtonText: 'Cancelar', confirmButtonColor: '#052A79', reverseButtons: true, focusCancel: true,
  });
  return r.isConfirmed ? String(r.value).trim() : null;
};

/** Consulta con descarte de respuestas viejas: si el filtro cambia, la anterior no pisa a la nueva. */
export function useConsulta<T>(consultar: () => Promise<T>, version: number) {
  const [datos, setDatos] = useState<T | null>(null);
  const [error, setError] = useState('');
  const [cargando, setCargando] = useState(true);
  useEffect(() => {
    let vigente = true;
    const ejecutar = async () => {
      setCargando(true);
      try {
        const respuesta = await consultar();
        if (vigente) { setDatos(respuesta); setError(''); }
      } catch (fallo) {
        if (vigente) setError(mensajeError(fallo));
      } finally {
        if (vigente) setCargando(false);
      }
    };
    void ejecutar();
    return () => { vigente = false; };
  }, [consultar, version]);
  return { datos, error, cargando };
}

export function useFiltros(inicial: FiltrosCorrelativos = {}) {
  const [filtros, setFiltros] = useState<FiltrosCorrelativos>(() => ({ pagina: 1, ...inicial }));
  const cambiar = useCallback((cambio: FiltrosCorrelativos) => setFiltros((f) => ({ ...f, pagina: 1, ...cambio })), []);
  return { filtros, cambiar };
}

/** Semáforo de hojas: rojo de 0 a 19, amarillo de 20 a 39, verde con 40 o más. Los mismos umbrales que los avisos de la campanita. */
export const UMBRAL_HOJAS = 20;
export const UMBRAL_HOJAS_VERDE = 40;
export const nivelHojas = (disponibles: number): Nivel => (disponibles < UMBRAL_HOJAS ? 'ROJO' : disponibles < UMBRAL_HOJAS_VERDE ? 'AMBAR' : 'VERDE');

/** Sede, tipo, período y demás filtros aplicados, para nombrar el archivo exportado. */
export const filtrosArchivo = (filtros: FiltrosCorrelativos, plantaKey: string, catalogo: CatalogoCorrelativos) => {
  const { serie, desde, hasta, ...otros } = filtros;
  return [catalogo.sedes.find((s) => s.key === plantaKey)?.nombre || plantaKey, serie && (serie === MIXTO ? serie : `DG-${serie}`),
    periodoArchivo(desde, hasta), ...Object.values(otros).filter((v) => typeof v === 'string')];
};

export const RECURSOS: Record<Recurso, string> = { CORRELATIVO: 'Correlativos', HOJA: 'Hojas', STICKER: 'Stickers' };
export const CLAVES = Object.keys(RECURSOS) as Recurso[];
export const rango = (desde: number, hasta: number) => (desde === hasta ? String(desde) : `${desde} - ${hasta}`);

/** El movimiento de un recurso dentro de una operación. */
export const deRecurso = <T extends { recurso: Recurso }>(movimientos: T[], recurso: Recurso) => movimientos.find((m) => m.recurso === recurso);

/** Número inicial y final de la operación, si movió correlativos. */
export const numerosDe = (movimientos: Pick<Movimiento, 'recurso' | 'numeroDesde' | 'numeroHasta'>[]) => {
  const m = deRecurso(movimientos, 'CORRELATIVO');
  return m?.numeroDesde ? rango(m.numeroDesde, m.numeroHasta ?? m.numeroDesde) : '-';
};
