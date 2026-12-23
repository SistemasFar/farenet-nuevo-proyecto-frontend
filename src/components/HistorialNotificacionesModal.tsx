import { useCallback, useEffect, useState } from 'react';
import { X, Loader2, Search, FileSpreadsheet } from 'lucide-react';
import { faregasFetch } from '../modules/faregas/services/faregas-http-client';
import { exportarExcel } from '../modules/faregas/utils/exportar-excel';
import { NotificationHistory } from './NotificationHistory';
import {
  obtenerPaginasVisibles,
  type NotificacionHistorial,
} from './historial-notificaciones.utils';

interface HistorialRespuesta {
  ok: boolean;
  data: NotificacionHistorial[];
  total: number;
  pagina: number;
  limite: number;
  totalPaginas: number;
}

interface Props {
  abierto: boolean;
  onCerrar: () => void;
  onIr?: (destino: string | null, id: number) => void;
}

interface FiltrosAplicados {
  busqueda: string;
  fechaDesde: string;
  fechaHasta: string;
}

interface CortesiaExportada extends Record<string, string | number> {
  fecha: string;
  hora: string;
  usuario: string;
  sede: string;
  tipo_certificado: string;
  numero: string;
  titular: string;
  valor_referencial: number;
  importe_cortesia: number;
  total_cobrado: number;
  comprobante: string;
  estado: string;
}

const mesActualLima = () => {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Lima', year: 'numeric', month: '2-digit', day: '2-digit'
  }).formatToParts(new Date());
  const valor = (tipo: Intl.DateTimeFormatPartTypes) => partes.find((p) => p.type === tipo)?.value || '';
  const anio = valor('year');
  const mes = valor('month');
  const ultimo = String(new Date(Date.UTC(Number(anio), Number(mes), 0)).getUTCDate()).padStart(2, '0');
  return { desde: `${anio}-${mes}-01`, hasta: `${anio}-${mes}-${ultimo}` };
};

const rangoMismoMes = (desde: string, hasta: string) => Boolean(
  desde && hasta && desde <= hasta && desde.slice(0, 7) === hasta.slice(0, 7)
);

export function HistorialNotificacionesModal({ abierto, onCerrar, onIr }: Props) {
  if (!abierto) return null;
  return <HistorialNotificacionesContenido onCerrar={onCerrar} onIr={onIr} />;
}

function HistorialNotificacionesContenido({ onCerrar, onIr }: Omit<Props, 'abierto'>) {
  const rangoInicial = mesActualLima();
  const [notificaciones, setNotificaciones] = useState<NotificacionHistorial[]>([]);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busqueda, setBusqueda] = useState('');
  const [fechaDesde, setFechaDesde] = useState(rangoInicial.desde);
  const [fechaHasta, setFechaHasta] = useState(rangoInicial.hasta);
  const [pagina, setPagina] = useState(1);
  const [totalPaginas, setTotalPaginas] = useState(1);
  const [total, setTotal] = useState(0);
  const [exportando, setExportando] = useState(false);
  const [filtrosAplicados, setFiltrosAplicados] = useState<FiltrosAplicados>({
    busqueda: '',
    fechaDesde: '',
    fechaHasta: '',
  });

  const cargar = useCallback(async (params?: { busqueda?: string; fechaDesde?: string; fechaHasta?: string; pagina?: number }) => {
    setCargando(true);
    setError(null);
    try {
      const q = new URLSearchParams();
      if (params?.busqueda) q.set('busqueda', params.busqueda);
      if (params?.fechaDesde) q.set('fechaDesde', params.fechaDesde);
      if (params?.fechaHasta) q.set('fechaHasta', params.fechaHasta);
      if (params?.pagina) q.set('pagina', String(params.pagina));
      q.set('limite', '10');

      const res = await faregasFetch(`/notificaciones/historial?${q.toString()}`, {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
      });
      const data = (res as unknown as HistorialRespuesta);
      setNotificaciones(data.data ?? []);
      setTotal(data.total ?? 0);
      setPagina(data.pagina ?? 1);
      setTotalPaginas(data.totalPaginas ?? 1);
      setFiltrosAplicados({
        busqueda: String(params?.busqueda || '').trim(),
        fechaDesde: String(params?.fechaDesde || ''),
        fechaHasta: String(params?.fechaHasta || ''),
      });
    } catch (err: unknown) {
      const mensaje = err instanceof Error ? err.message : 'No se pudo cargar el historial.';
      setError(mensaje);
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    const temporizador = window.setTimeout(() => {
      void cargar({ fechaDesde: rangoInicial.desde, fechaHasta: rangoInicial.hasta, pagina: 1 });
    }, 0);
    return () => window.clearTimeout(temporizador);
  }, [cargar, rangoInicial.desde, rangoInicial.hasta]);

  useEffect(() => {
    const cerrarConEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onCerrar();
    };
    window.addEventListener('keydown', cerrarConEscape);
    return () => window.removeEventListener('keydown', cerrarConEscape);
  }, [onCerrar]);

  const buscar = () => {
    if (fechaDesde && fechaHasta && fechaDesde > fechaHasta) {
      setError('La fecha Desde no puede ser posterior a la fecha Hasta.');
      return;
    }
    setPagina(1);
    void cargar({ busqueda, fechaDesde, fechaHasta, pagina: 1 });
  };

  const exportarCortesias = async () => {
    if (!rangoMismoMes(fechaDesde, fechaHasta)) {
      setError('La exportación de cortesías admite como máximo un mes calendario.');
      return;
    }
    setExportando(true);
    setError(null);
    try {
      const q = new URLSearchParams({ fechaDesde, fechaHasta });
      if (busqueda.trim()) q.set('busqueda', busqueda.trim());
      const respuesta = await faregasFetch(
        `/notificaciones/cortesias/exportar?${q.toString()}`
      ) as unknown as { ok: boolean; data: CortesiaExportada[] };
      const filas = respuesta.data || [];
      exportarExcel('cortesias_faregas', 'Cortesías', [
        { key: 'fecha', header: 'Fecha', width: 12, format: 'text' },
        { key: 'hora', header: 'Hora', width: 10, format: 'text' },
        { key: 'usuario', header: 'Usuario', width: 26 },
        { key: 'sede', header: 'Sede', width: 18 },
        { key: 'tipo_certificado', header: 'Tipo de certificado', width: 24 },
        { key: 'numero', header: 'Número', width: 20, format: 'text' },
        { key: 'titular', header: 'Titular', width: 32 },
        { key: 'valor_referencial', header: 'Valor referencial', width: 18, format: 'currency' },
        { key: 'importe_cortesia', header: 'Importe de cortesía', width: 20, format: 'currency' },
        { key: 'total_cobrado', header: 'Total cobrado', width: 16, format: 'currency' },
        { key: 'comprobante', header: 'Comprobante', width: 20, format: 'text' },
        { key: 'estado', header: 'Estado', width: 24 },
      ], filas);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'No se pudo exportar el historial de cortesías.');
    } finally {
      setExportando(false);
    }
  };

  const limpiar = () => {
    const mes = mesActualLima();
    setBusqueda('');
    setFechaDesde(mes.desde);
    setFechaHasta(mes.hasta);
    setPagina(1);
    void cargar({ fechaDesde: mes.desde, fechaHasta: mes.hasta, pagina: 1 });
  };

  const cambiarPagina = (nuevaPagina: number) => {
    setPagina(nuevaPagina);
    void cargar({ busqueda, fechaDesde, fechaHasta, pagina: nuevaPagina });
  };

  return (
    <div className="fg-modal fixed inset-0 z-[100]" role="dialog" aria-modal="true" aria-labelledby="historial-notificaciones-titulo">
      <div className="fg-modal-panel fg-modal-panel--amplia max-w-4xl">
        <header className="fg-modal-cabecera">
          <div>
            <h2 id="historial-notificaciones-titulo" className="font-black">Historial de notificaciones</h2>
            <p className="text-xs text-blue-100">Todas las notificaciones del usuario, incluidas las ya atendidas y leídas.</p>
          </div>
          <button type="button" aria-label="Cerrar" onClick={onCerrar} className="rounded-lg p-2 hover:bg-white/10">
            <X className="h-5 w-5" />
          </button>
        </header>

        <div className="border-b bg-slate-50 p-4">
          <div className="fg-filtros flex flex-wrap gap-3">
            <div className="flex-1 min-w-[200px]">
              <label className="mb-1 block text-xs font-bold text-slate-500">
                Buscar por nombre, certificado, comprobante o sede
              </label>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') buscar(); }}
                  placeholder="Nombre, usuario, certificado, comprobante o sede..."
                  aria-label="Buscar por nombre, usuario, certificado, comprobante o sede"
                  className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-10 pr-3 text-sm text-slate-900 caret-slate-900 placeholder:text-slate-400"
                />
              </div>
            </div>
            <div className="min-w-[140px]">
              <label className="mb-1 block text-xs font-bold text-slate-500">Fecha desde</label>
              <input
                type="date"
                value={fechaDesde}
                onChange={(e) => setFechaDesde(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white py-2 px-3 text-sm text-slate-900 [color-scheme:light]"
              />
            </div>
            <div className="min-w-[140px]">
              <label className="mb-1 block text-xs font-bold text-slate-500">Fecha hasta</label>
              <input
                type="date"
                value={fechaHasta}
                onChange={(e) => setFechaHasta(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white py-2 px-3 text-sm text-slate-900 [color-scheme:light]"
              />
            </div>
            <div className="flex flex-wrap items-end gap-2">
              <button
                type="button"
                onClick={buscar}
                disabled={cargando}
                className="flex items-center gap-1 rounded-lg bg-fg-azul px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
              >
                <Search className="h-4 w-4" /> Buscar
              </button>
              <button
                type="button"
                onClick={limpiar}
                disabled={cargando}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-bold text-slate-700 disabled:opacity-50"
              >
                Limpiar
              </button>
              <button
                type="button"
                onClick={() => void exportarCortesias()}
                disabled={cargando || exportando}
                className="flex items-center gap-1 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-bold text-white disabled:opacity-50"
              >
                {exportando ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileSpreadsheet className="h-4 w-4" />}
                Exportar cortesías
              </button>
            </div>
          </div>
          {(filtrosAplicados.busqueda || filtrosAplicados.fechaDesde || filtrosAplicados.fechaHasta) && (
            <div className="mt-3 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-900" role="status">
              Filtros aplicados:
              {filtrosAplicados.busqueda && <> búsqueda “{filtrosAplicados.busqueda}”</>}
              {filtrosAplicados.fechaDesde && <> · desde {filtrosAplicados.fechaDesde}</>}
              {filtrosAplicados.fechaHasta && <> · hasta {filtrosAplicados.fechaHasta}</>}
              {' · '}{total} resultado{total !== 1 ? 's' : ''}
            </div>
          )}
        </div>

        <div className="fg-modal-cuerpo">
          {cargando && notificaciones.length === 0 ? (
            <div className="flex items-center justify-center h-32 text-sm text-slate-500">
              <Loader2 className="h-5 w-5 animate-spin mr-2" /> Cargando historial…
            </div>
          ) : error ? (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</div>
          ) : notificaciones.length === 0 ? (
            <p className="text-center py-8 text-sm text-slate-500">No se encontraron notificaciones.</p>
          ) : (
            <NotificationHistory notificaciones={notificaciones} onIr={onIr} />
          )}
        </div>

        {total > 0 && (
          <footer className="flex items-center justify-between border-t bg-slate-50 px-5 py-3">
            <span className="text-xs text-slate-500">
              {total} notificación{total !== 1 ? 'es' : ''} · Mostrando máximo 10 · Página {pagina} de {totalPaginas}
            </span>
            <nav className="flex items-center gap-1" aria-label="Paginación del historial">
              <button
                type="button"
                disabled={pagina <= 1 || cargando}
                onClick={() => cambiarPagina(pagina - 1)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 disabled:opacity-40"
              >
                Anterior
              </button>
              {obtenerPaginasVisibles(pagina, totalPaginas).map((item, indice) => (
                item === 'ellipsis' ? (
                  <span key={`ellipsis-${indice}`} className="px-2 text-sm text-slate-400" aria-hidden="true">…</span>
                ) : (
                  <button
                    key={item}
                    type="button"
                    disabled={cargando}
                    aria-current={item === pagina ? 'page' : undefined}
                    aria-label={`Ir a la página ${item}`}
                    onClick={() => cambiarPagina(item)}
                    className={`min-w-9 rounded-lg border px-3 py-2 text-xs font-black ${
                      item === pagina
                        ? 'border-fg-azul bg-fg-azul text-white'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                    } disabled:opacity-40`}
                  >
                    {item}
                  </button>
                )
              ))}
              <button
                type="button"
                disabled={pagina >= totalPaginas || cargando}
                onClick={() => cambiarPagina(pagina + 1)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-bold text-slate-700 disabled:opacity-40"
              >
                Siguiente
              </button>
            </nav>
          </footer>
        )}
      </div>
    </div>
  );
}
