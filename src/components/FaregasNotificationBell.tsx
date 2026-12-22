import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Bell,
  Loader2,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import Swal from 'sweetalert2';
import { io } from 'socket.io-client';
import { HistorialNotificacionesModal } from './HistorialNotificacionesModal';
import { faregasFetch } from '../modules/faregas/services/faregas-http-client';
import { resolverPermisosConfiguracionFaregas } from '../modules/faregas/utils/configuracion-permisos';

export interface NotificacionFaregas {
  id: number;
  evento_clave: string;
  tipo: string;
  titulo: string;
  mensaje: string;
  planta_key: string | null;
  empresa_key: string | null;
  entidad_tipo: string | null;
  entidad_id: number | null;
  destino_navegacion: string | null;
  fecha_creacion: string;
  leida: boolean;
  fecha_lectura: string | null;
  // Campos enriquecidos del backend
  solicitud_tipo_operacion?: string | null;
  estado_solicitud?: string | null;
  solicitante_nombre?: string | null;
  autorizador_nombre?: string | null;
  fecha_decision?: string | null;
  sustento_solicitud?: string | null;
  certificado_numero?: string | null;
  comprobante_numero?: string | null;
  tipo_comprobante?: string | null;
}

interface NotificacionesRespuesta {
  ok: boolean;
  data: NotificacionFaregas[];
}

interface SinLeerRespuesta {
  ok: boolean;
  count: number;
}

const POLL_INTERVAL_VISIBLE_MS = 5_000;
const POLL_INTERVAL_HIDDEN_MS = 30_000;
const TOAST_MS = 2_000;
const SOCKET_URL_RESUELTA = import.meta.env.VITE_API_URL
  ? import.meta.env.VITE_API_URL.replace(/\/api\/?$/, '')
  : window.location.origin;
const SOCKET_URL = SOCKET_URL_RESUELTA || window.location.origin;

/**
 * Rutas internas permitidas para el botón IR.
 * Se valida estrictamente el destino_navegacion recibido del backend.
 */
const RUTAS_PERMITIDAS = ['/faregas/solicitudes-operacion', '/faregas/certificados'];
/** Avisos de stock: abren Configuración > Correlativos en la sede y el tipo del aviso. */
const RUTA_CONFIGURACION = '/faregas/configuracion';

const esDestinoCorrelativos = (destino: string | null): boolean =>
  destino === RUTA_CONFIGURACION || Boolean(destino?.startsWith(`${RUTA_CONFIGURACION}?tab=correlativos`));

/** El backend lo vuelve a comprobar; aquí solo se evita llevar al usuario a una pantalla que no puede usar. */
const puedeAbrirCorrelativos = (): boolean => {
  try {
    return resolverPermisosConfiguracionFaregas(JSON.parse(sessionStorage.getItem('faregasUser') || '{}')?.permisos || []).hasCorrelativos;
  } catch {
    return false;
  }
};

const esRutaPermitida = (destino: string | null): boolean => {
  if (!destino || typeof destino !== 'string') return false;
  if (!destino.startsWith('/')) return false;
  if (esDestinoCorrelativos(destino)) return true;
  return RUTAS_PERMITIDAS.some((prefijo) => destino === prefijo || destino.startsWith(`${prefijo}/`));
};

const rutaDestino = (destino: string): string =>
  destino === RUTA_CONFIGURACION ? `${destino}?tab=correlativos` : destino;

const formatearFechaHora = (valor: string): string => {
  try {
    const fecha = new Date(valor);
    if (Number.isNaN(fecha.getTime())) return valor;
    return fecha.toLocaleString('es-PE', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return valor;
  }
};

const claseEstado = (leida: boolean): string => {
  return leida
    ? 'bg-slate-100 text-slate-500 border-slate-200'
    : 'bg-blue-50 text-blue-700 border-blue-100';
};

const textoEstado = (leida: boolean): string => (leida ? 'Leída' : 'Nueva');

export function FaregasNotificationBell({
  user,
  accessToken,
}: {
  user: { username: string } | null;
  accessToken: string;
}) {
  const [notificaciones, setNotificaciones] = useState<NotificacionFaregas[]>([]);
  const [sinLeer, setSinLeer] = useState(0);
  const [cargando, setCargando] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);
  const [historialOpen, setHistorialOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const toastMostrado = useRef(new Set<number>());
  const mountedRef = useRef(true);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const notificacionesPreviasRef = useRef<NotificacionFaregas[]>([]);
  const usuarioRef = useRef(user?.username || '');
  const visibleRef = useRef(true);
  const panelRef = useRef<HTMLDivElement>(null);

  const headers = useMemo(() => ({ 'Content-Type': 'application/json' }), []);

  const cargarNotificaciones = useCallback(async () => {
    if (!mountedRef.current) return;
    const token = sessionStorage.getItem('faregasAccessToken');
    setCargando(true);
    setError(null);
    try {
      const res = await faregasFetch('/notificaciones', {
        method: 'GET',
        headers,
      });
      if (!mountedRef.current || sessionStorage.getItem('faregasAccessToken') !== token) return;
      const datos = (res as unknown as NotificacionesRespuesta).data ?? [];
      const ordenadas = datos.sort(
        (a, b) =>
          new Date(b.fecha_creacion).getTime() - new Date(a.fecha_creacion).getTime()
      );
      setNotificaciones(ordenadas);

      const previas = notificacionesPreviasRef.current;
      const previasIds = new Set(previas.map((n) => n.id));
      const nuevas = ordenadas.filter((n) => !previasIds.has(n.id) && !n.leida);
      if (previas.length > 0 && nuevas.length > 0) {
        const idsMostrar = nuevas
          .filter((n) => !toastMostrado.current.has(n.id))
          .map((n) => n.id);
        if (idsMostrar.length > 0) {
          idsMostrar.forEach(id => toastMostrado.current.add(id));
          void Swal.fire({
            toast: true,
            position: 'top-end',
            timer: TOAST_MS,
            timerProgressBar: true,
            showConfirmButton: false,
            icon: 'info',
            title: `Nueva notificación${idsMostrar.length > 1 ? 's' : ''}`,
            html: nuevas
              .filter((n) => idsMostrar.includes(n.id))
              .map((n) => `<div style="text-align:left">${n.titulo}</div>`)
              .join(''),
          });
        }
      }
      notificacionesPreviasRef.current = ordenadas;
    } catch (err: unknown) {
      const mensaje =
        err instanceof Error ? err.message : 'No se pudieron cargar las notificaciones.';
      setError(mensaje);
    } finally {
      if (mountedRef.current) setCargando(false);
    }
  }, [headers]);

  const contarSinLeer = useCallback(async () => {
    if (!mountedRef.current) return;
    const token = sessionStorage.getItem('faregasAccessToken');
    try {
      const res = await faregasFetch('/notificaciones/sin-leer', {
        method: 'GET',
        headers,
      });
      if (!mountedRef.current || sessionStorage.getItem('faregasAccessToken') !== token) return;
      const count = (res as unknown as SinLeerRespuesta).count ?? 0;
      setSinLeer(Number(count));
    } catch {
      // Fallo silencioso: no bloquear el Header.
    }
  }, [headers]);

  const limpiarEstado = useCallback(() => {
    setNotificaciones([]);
    setSinLeer(0);
    setError(null);
    toastMostrado.current.clear();
    notificacionesPreviasRef.current = [];
  }, []);

  const detenerPolling = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const iniciarPolling = useCallback(() => {
    detenerPolling();
    const intervalMs = visibleRef.current ? POLL_INTERVAL_VISIBLE_MS : POLL_INTERVAL_HIDDEN_MS;
    timerRef.current = setInterval(() => {
      void cargarNotificaciones();
      void contarSinLeer();
    }, intervalMs);
  }, [detenerPolling, cargarNotificaciones, contarSinLeer]);

  const manejarEventoSocket = useCallback(() => {
    void cargarNotificaciones();
    void contarSinLeer();
  }, [cargarNotificaciones, contarSinLeer]);

  useEffect(() => {
    if (!accessToken || !user?.username) return;

    const socket = io(SOCKET_URL, { withCredentials: true, auth: { token: accessToken } });
    let conectado = false;
    const alConectar = () => {
      if (conectado) manejarEventoSocket();
      conectado = true;
    };
    socket.on('notificacionActualizada', manejarEventoSocket);
    socket.on('connect', alConectar);

    return () => {
      socket.off('notificacionActualizada', manejarEventoSocket);
      socket.off('connect', alConectar);
      socket.disconnect();
    };
  }, [accessToken, user?.username, manejarEventoSocket]);

  const marcarLeida = useCallback(async (id: number) => {
    if (!mountedRef.current) return;
    try {
      await faregasFetch(
        `/notificaciones/${id}/leer`,
        { method: 'PUT', headers }
      );
      setNotificaciones((prev) =>
        prev.map((n) => (n.id === id ? { ...n, leida: true } : n))
      );
      setSinLeer((prev) => Math.max(0, prev - 1));
    } catch (err: unknown) {
      const mensaje =
        err instanceof Error ? err.message : 'No se pudo marcar como leída.';
      setError(mensaje);
    }
  }, [headers]);

  const marcarTodasLeidas = useCallback(async () => {
    if (!mountedRef.current) return;
    try {
      await faregasFetch('/notificaciones/leer-todas', {
        method: 'PUT',
        headers
      });
      setNotificaciones((prev) =>
        prev.map((n) => ({ ...n, leida: true }))
      );
      setSinLeer(0);
    } catch (err: unknown) {
      const mensaje =
        err instanceof Error ? err.message : 'No se pudo marcar todas como leídas.';
      setError(mensaje);
    }
  }, [headers]);

  const navigate = useNavigate();

  const sinAccesoACorrelativos = useCallback((destino: string | null) => {
    if (!esDestinoCorrelativos(destino) || puedeAbrirCorrelativos()) return false;
    void Swal.fire({
      icon: 'info',
      title: 'Sin acceso a Correlativos',
      text: 'Tu perfil recibe este aviso, pero no tiene habilitado Configuración, Correlativos.',
    });
    return true;
  }, []);

  const manejarIr = useCallback(
    (notificacion: NotificacionFaregas) => {
      const destino = notificacion.destino_navegacion;
      if (!esRutaPermitida(destino)) {
        void Swal.fire({
          icon: 'warning',
          title: 'Destino no permitido',
          text: 'No se puede navegar al destino de esta notificación.',
          timer: 2500,
          showConfirmButton: false,
        });
        return;
      }
      if (sinAccesoACorrelativos(destino)) return;
      navigate(rutaDestino(destino as string));
      void marcarLeida(notificacion.id);
      setPanelOpen(false);
    },
    [navigate, marcarLeida, setPanelOpen, sinAccesoACorrelativos]
  );

  useEffect(() => {
    mountedRef.current = true;
    const usuarioActual = user?.username || '';
    if (usuarioActual !== usuarioRef.current) {
      limpiarEstado();
      usuarioRef.current = usuarioActual;
    }
    if (usuarioActual) {
      void cargarNotificaciones();
      void contarSinLeer();
      iniciarPolling();
    } else {
      detenerPolling();
      limpiarEstado();
    }
    return () => {
      mountedRef.current = false;
      detenerPolling();
    };
  }, [user?.username, cargarNotificaciones, contarSinLeer, iniciarPolling, detenerPolling, limpiarEstado]);

  // Pausar/reanudar polling según visibilidad de la pestaña
  useEffect(() => {
    const manejarVisibilidad = () => {
      visibleRef.current = !document.hidden;
      if (mountedRef.current && user?.username) {
        iniciarPolling();
      }
    };
    document.addEventListener('visibilitychange', manejarVisibilidad);
    return () => {
      document.removeEventListener('visibilitychange', manejarVisibilidad);
    };
  }, [iniciarPolling, user?.username]);

  useEffect(() => {
    const cerrarAlHacerClickFuera = (event: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(event.target as Node)) {
        setPanelOpen(false);
      }
    };

    document.addEventListener('mousedown', cerrarAlHacerClickFuera);
    return () => document.removeEventListener('mousedown', cerrarAlHacerClickFuera);
  }, []);

  return (
    <>
    <div className="relative" ref={panelRef}>
      <button
        type="button"
        onClick={() => setPanelOpen((p) => !p)}
        className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/20 text-white transition hover:bg-white/10"
        aria-label={`Notificaciones${sinLeer > 0 ? `, ${sinLeer} sin leer` : ''}`}
        aria-expanded={panelOpen}
      >
        <Bell className="h-5 w-5" />
        {sinLeer > 0 && (
          <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-red-500" />
        )}
        {sinLeer > 0 && (
          <span aria-hidden="true" className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-[#0033a0] bg-red-600 px-1 text-[10px] font-bold leading-none text-white">
            {sinLeer > 99 ? '99+' : sinLeer}
          </span>
        )}
      </button>

      {panelOpen && (
        <div role="region" aria-label="Panel de notificaciones" className="faregas-header-popover fg-notificaciones absolute right-0 z-50 mt-2 w-[min(24rem,calc(100vw-1.5rem))] rounded-2xl border border-slate-200 bg-white p-3 shadow-xl text-slate-800">
          <div className="mb-2 flex shrink-0 flex-wrap items-center justify-between gap-x-3">
            <h3 className="text-sm font-black">Notificaciones</h3>
            <div className="flex flex-wrap items-center gap-x-4">
              <button
                type="button"
                onClick={() => { setPanelOpen(false); setHistorialOpen(true); }}
                className="min-h-9 text-xs text-slate-600 underline hover:text-slate-800"
              >
                Ver historial
              </button>
              {sinLeer > 0 && (
                <button
                  type="button"
                  onClick={marcarTodasLeidas}
                  className="min-h-9 text-xs text-blue-700 underline hover:text-blue-800"
                >
                  Marcar todas como leídas
                </button>
              )}
            </div>
          </div>

          {cargando && notificaciones.length === 0 && !error ? (
            <div className="flex items-center justify-center h-32 text-xs text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin mr-2" /> Cargando…
            </div>
          ) : (
            <>
              {error && (
                <div className="mb-2 shrink-0 rounded-lg border border-amber-100 bg-amber-50 p-2 text-xs text-amber-800">
                  {error}
                  <button
                    type="button"
                    onClick={cargarNotificaciones}
                    className="ml-2 text-xs underline hover:text-amber-700"
                  >
                    Reintentar
                  </button>
                </div>
              )}

              {notificaciones.length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-4">
                  No tienes notificaciones
                </p>
              ) : (
                <div className="fg-notificaciones-lista space-y-2 pr-1" tabIndex={0} role="group" aria-label="Lista de notificaciones">
                  {notificaciones.map((n) => (
                    <div
                      key={n.id}
                      className={`rounded-lg border p-2 text-sm cursor-pointer hover:bg-slate-50 transition ${
                        !n.leida ? 'border-blue-100 bg-blue-50' : 'border-slate-200 bg-white'
                      }`}
                      role="button"
                      tabIndex={0}
                      onClick={() => manejarIr(n)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault();
                          manejarIr(n);
                        }
                      }}
                    >
                      <div className="mb-1 flex items-start justify-between gap-2">
                        <span
                          className={`font-bold text-slate-800 ${!n.leida ? 'text-blue-700' : ''}`}
                        >
                          {n.titulo}
                        </span>
                        <span
                          className={`shrink-0 text-[10px] font-bold rounded-full px-2 py-0.5 ${claseEstado(n.leida)}`}
                        >
                          {textoEstado(n.leida)}
                        </span>
                      </div>
                      <p className="faregas-notificacion-texto text-slate-600 mb-1 line-clamp-2">
                        {n.mensaje}
                      </p>
                      {(n.solicitante_nombre || n.certificado_numero || n.comprobante_numero) && (
                        <div className="flex flex-wrap gap-2 text-[10px] text-slate-500 mt-1">
                          {n.solicitante_nombre && <span>Solicitante: {n.solicitante_nombre}</span>}
                          {n.autorizador_nombre && <span>Autorizador: {n.autorizador_nombre}</span>}
                          {n.certificado_numero && <span>Cert: {n.certificado_numero}</span>}
                          {n.comprobante_numero && <span>Comp: {n.comprobante_numero}</span>}
                          {n.solicitud_tipo_operacion && <span>Op: {n.solicitud_tipo_operacion}</span>}
                        </div>
                      )}
                      <div className="flex justify-between text-[10px] text-slate-500 mt-1">
                        <span>{n.planta_key || '-'}</span>
                        <span>{formatearFechaHora(n.fecha_creacion)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
    <HistorialNotificacionesModal
      abierto={historialOpen}
      onCerrar={() => setHistorialOpen(false)}
      onIr={(destino, id) => {
        if (destino && !sinAccesoACorrelativos(destino)) {
          navigate(rutaDestino(destino));
          void marcarLeida(id);
        }
        setHistorialOpen(false);
      }}
    />
    </>
  );
}
