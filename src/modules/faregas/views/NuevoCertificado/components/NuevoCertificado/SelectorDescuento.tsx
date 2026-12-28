/* eslint-disable react-hooks/set-state-in-effect */
import { useState, useEffect, useRef } from 'react';
import { Tag, CheckCircle2, AlertCircle, Loader2, Sparkles } from 'lucide-react';
import {
  listarDescuentosDisponibles,
  aplicarDescuentoDirecto,
  quitarDescuentoBorrador,
  obtenerDescuentoBorrador,
  type DescuentoDisponible,
  type ConsultaDescuentoResult
} from '../../../../services/faregas-descuentos.api';
import Swal from 'sweetalert2';

interface SelectorDescuentoProps {
  certificadoId?: number;
  descuentoActual?: ConsultaDescuentoResult | null;
  onDescuentoChange?: (descuento: ConsultaDescuentoResult | null) => void;
  tienePagosRegistrados?: boolean;
  confirmarCambioACortesia?: () => Promise<boolean>;
  /** Guarda antes lo pendiente del paso Pago: al volver de CRÉDITO, el servidor todavía tendría la orden a crédito. */
  sincronizarPago?: () => Promise<void>;
  disabled?: boolean;
}

type ModoDescuento = 'sin' | 'con' | 'cortesia';

export function SelectorDescuento({
  certificadoId,
  descuentoActual,
  onDescuentoChange,
  tienePagosRegistrados = false,
  confirmarCambioACortesia,
  sincronizarPago,
  disabled = false,
}: SelectorDescuentoProps) {
  const [descuentosDisponibles, setDescuentosDisponibles] = useState<DescuentoDisponible[]>([]);
  const [cargandoLista, setCargandoLista] = useState(false);
  const [aplicando, setAplicando] = useState(false);
  const [modoDescuento, setModoDescuento] = useState<ModoDescuento>(() => {
    if (descuentoActual?.autorizaGratuidad) return 'cortesia';
    if (descuentoActual) return 'con';
    return 'sin';
  });
  const [descuentoSeleccionadoId, setDescuentoSeleccionadoId] = useState<string>(
    descuentoActual?.descuentoId ? String(descuentoActual.descuentoId) : ''
  );
  const [descuentoAplicado, setDescuentoAplicado] = useState<ConsultaDescuentoResult | null>(
    descuentoActual || null
  );
  const [errorCarga, setErrorCarga] = useState<string | null>(null);

  const onChangeRef = useRef(onDescuentoChange);
  const descuentoActualRef = useRef(descuentoActual);
  useEffect(() => {
    onChangeRef.current = onDescuentoChange;
  }, [onDescuentoChange]);
  useEffect(() => {
    descuentoActualRef.current = descuentoActual;
  }, [descuentoActual]);

  useEffect(() => {
    if (!certificadoId) return;
    let cancelado = false;
    setCargandoLista(true);
    setErrorCarga(null);

    Promise.all([
      listarDescuentosDisponibles(certificadoId),
      obtenerDescuentoBorrador(certificadoId),
    ])
      .then(([disponibles, guardado]) => {
        if (cancelado) return;
        setDescuentosDisponibles(disponibles);
        if (guardado) {
          setDescuentoAplicado(guardado);
          setDescuentoSeleccionadoId(String(guardado.descuentoId));
          setModoDescuento(guardado.autorizaGratuidad ? 'cortesia' : 'con');
          onChangeRef.current?.(guardado);
        } else if (descuentoActualRef.current) {
          const descuento = descuentoActualRef.current;
          setDescuentoAplicado(descuento);
          setDescuentoSeleccionadoId(String(descuento.descuentoId));
          setModoDescuento(descuento.autorizaGratuidad ? 'cortesia' : 'con');
        }
      })
      .catch((err: unknown) => {
        if (cancelado) return;
        setErrorCarga(err instanceof Error ? err.message : 'No se pudieron cargar los descuentos disponibles.');
      })
      .finally(() => {
        if (!cancelado) setCargandoLista(false);
      });

    return () => {
      cancelado = true;
    };
  }, [certificadoId]);

  const seleccionarSinDescuento = async () => {
    const descuentoAnterior = descuentoAplicado;
    const modoAnterior = modoDescuento;
    setModoDescuento('sin');
    setDescuentoSeleccionadoId('');

    if (!certificadoId) {
      setDescuentoAplicado(null);
      onChangeRef.current?.(null);
      return;
    }

    setAplicando(true);
    try {
      await quitarDescuentoBorrador(certificadoId);
      setDescuentoAplicado(null);
      onChangeRef.current?.(null);
    } catch (err: unknown) {
      setModoDescuento(modoAnterior);
      setDescuentoSeleccionadoId(descuentoAnterior ? String(descuentoAnterior.descuentoId) : '');
      Swal.fire('Error', err instanceof Error ? err.message : 'No se pudo retirar el descuento.', 'error');
    } finally {
      setAplicando(false);
    }
  };

  const seleccionarConDescuento = async () => {
    if (modoDescuento === 'cortesia') {
      if (certificadoId) {
        setAplicando(true);
        try {
          await quitarDescuentoBorrador(certificadoId);
          setDescuentoAplicado(null);
          onChangeRef.current?.(null);
        } catch (err: unknown) {
          Swal.fire('Error', err instanceof Error ? err.message : 'No se pudo retirar la cortesía.', 'error');
          return;
        } finally {
          setAplicando(false);
        }
      }
    }
    setModoDescuento('con');
    setDescuentoSeleccionadoId('');
  };

  const handleSeleccionarCortesia = async () => {
    if (tienePagosRegistrados) {
      await Swal.fire({
        icon: 'warning',
        title: 'Pagos registrados',
        text: 'Para aplicar cortesía debe eliminar los pagos registrados previamente.',
        confirmButtonColor: '#07358F'
      });
      return;
    }

    if (confirmarCambioACortesia && !(await confirmarCambioACortesia())) return;

    if (!certificadoId) return;

    const modoAnterior = modoDescuento;
    const descuentoAnterior = descuentoAplicado;
    setModoDescuento('cortesia');
    setDescuentoSeleccionadoId('');
    setAplicando(true);

    try {
      // La API devuelve la modalidad de cortesía disponible para cualquier certificado.
      const descGratuito = descuentosDisponibles.find(
        (d) => d.autorizaGratuidad || d.id === 17 || String(d.codigo || '').toUpperCase() === 'CORTESIA_FAREGAS'
      );
      const cortesiaId = descGratuito ? descGratuito.id : 17;
      await sincronizarPago?.();
      const resultado: ConsultaDescuentoResult = await aplicarDescuentoDirecto(certificadoId, cortesiaId);
      setDescuentoAplicado(resultado);
      onChangeRef.current?.(resultado);
      Swal.fire({
        icon: 'success',
        title: 'Cortesía Aplicada',
        text: 'Se aplicó la cortesía (Operación Gratuita).',
        timer: 1800,
        showConfirmButton: false,
      });
    } catch (err: unknown) {
      setModoDescuento(modoAnterior);
      setDescuentoAplicado(descuentoAnterior);
      const mensaje = err instanceof Error ? err.message : 'No se pudo aplicar la cortesía seleccionada.';
      Swal.fire('Error', mensaje, 'error');
    } finally {
      setAplicando(false);
    }
  };

  const handleSeleccionarDescuento = async (idStr: string) => {
    if (!certificadoId) return;
    setDescuentoSeleccionadoId(idStr);

    if (!idStr) {
      seleccionarSinDescuento();
      return;
    }

    const descuentoId = Number(idStr);
    setModoDescuento('con');
    setAplicando(true);
    try {
      await sincronizarPago?.();
      const resultado = await aplicarDescuentoDirecto(certificadoId, descuentoId);
      setDescuentoAplicado(resultado);
      onChangeRef.current?.(resultado);
      Swal.fire({
        icon: 'success',
        title: 'Descuento Aplicado',
        text: `Se aplicó "${resultado.nombre}" correctamente.`,
        timer: 1800,
        showConfirmButton: false,
      });
    } catch (err: unknown) {
      const mensaje = err instanceof Error ? err.message : 'No se pudo aplicar el descuento seleccionado.';
      Swal.fire('Error', mensaje, 'error');
      setDescuentoSeleccionadoId(descuentoAplicado ? String(descuentoAplicado.descuentoId) : '');
    } finally {
      setAplicando(false);
    }
  };

  return (
    <div className="space-y-4 pt-2 animate-in fade-in slide-in-from-top-2 duration-300">
      {disabled && (
        <p role="status" className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-800">
          CRÉDITO no admite descuentos ni cortesías. Cambie a CONTADO para administrar el beneficio.
        </p>
      )}
      <div className="space-y-1.5">
        <label htmlFor="selector-descuento-directo" className="text-xs font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
          <Tag className="h-3.5 w-3.5 text-fg-azul" />
          Descuento
        </label>

        <div className="flex flex-wrap gap-4 mb-3">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="radio"
              name="tipoDescuento"
              checked={modoDescuento === 'sin'}
              onChange={() => void seleccionarSinDescuento()}
              disabled={disabled || aplicando}
              className="h-4 w-4 text-fg-azul focus:ring-fg-azul"
            />
            <span className="text-sm font-bold text-slate-700">Sin descuento</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="radio"
              name="tipoDescuento"
              checked={modoDescuento === 'con'}
              onChange={() => void seleccionarConDescuento()}
              disabled={disabled || aplicando}
              className="h-4 w-4 text-fg-azul focus:ring-fg-azul"
            />
            <span className="text-sm font-bold text-slate-700">Con descuento</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="radio"
                name="tipoDescuento"
                checked={modoDescuento === 'cortesia'}
                onChange={() => void handleSeleccionarCortesia()}
                disabled={disabled || aplicando}
                className="h-4 w-4 text-fg-azul focus:ring-fg-azul"
              />
              <span className="text-sm font-bold text-emerald-700 flex items-center gap-1">
                <Sparkles className="h-3.5 w-3.5" />
                Cortesía
              </span>
          </label>
        </div>

        {modoDescuento === 'con' && cargandoLista ? (
          <div className="flex items-center gap-2.5 h-[42px] px-4 rounded-xl border border-slate-200 bg-slate-50 text-xs font-semibold text-slate-500">
            <Loader2 className="h-4 w-4 animate-spin text-fg-azul" />
            Cargando descuentos configurados para este servicio...
          </div>
        ) : modoDescuento === 'con' && errorCarga ? (
          <div className="flex items-center gap-2 p-3 rounded-xl border border-red-200 bg-red-50 text-xs text-red-700 font-medium">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span>{errorCarga}</span>
          </div>
        ) : modoDescuento === 'con' && descuentosDisponibles.length === 0 ? (
          <div className="p-4 rounded-xl border border-amber-200 bg-amber-50 text-xs font-medium text-amber-800">
            No hay descuentos disponibles para este certificado.
          </div>
        ) : modoDescuento === 'con' ? (
          <div className="relative">
            <select
              id="selector-descuento-directo"
              value={descuentoSeleccionadoId}
              onChange={(e) => void handleSeleccionarDescuento(e.target.value)}
              disabled={disabled || aplicando}
              className="h-[44px] w-full rounded-xl border-2 border-slate-200 bg-white px-4 text-sm font-semibold text-slate-800 transition-colors focus:border-fg-medio focus:ring-0 disabled:opacity-60 cursor-pointer"
            >
              <option value="">-- Seleccione un descuento de la lista --</option>
              {descuentosDisponibles.map((desc) => (
                <option key={desc.id} value={desc.id}>
                  {desc.nombre} — {desc.beneficio} {desc.empresaAliada ? `(${desc.empresaAliada})` : ''}
                </option>
              ))}
            </select>
            {aplicando && (
              <div className="absolute right-3 top-1/2 -translate-y-1/2">
                <Loader2 className="h-4 w-4 animate-spin text-fg-azul" />
              </div>
            )}
          </div>
        ) : null}
      </div>

      {descuentoAplicado && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 animate-in fade-in slide-in-from-top-1 duration-300">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
              <div>
                <h5 className="text-xs font-black text-emerald-900 uppercase tracking-wide">
                  {descuentoAplicado.autorizaGratuidad ? 'CORTESÍA FAREGAS' : descuentoAplicado.nombre}
                </h5>
                <p className="text-[11px] font-semibold text-emerald-700">
                  {descuentoAplicado.autorizaGratuidad
                    ? 'Operación gratuita autorizada; se mantiene separada de los descuentos comerciales.'
                    : descuentoAplicado.beneficio || (descuentoAplicado.tipoCalculo === 'PORCENTAJE' ? `${descuentoAplicado.valor}% de descuento` : `Monto fijo -S/ ${descuentoAplicado.importeDescuento.toFixed(2)}`)}
                  {!descuentoAplicado.autorizaGratuidad && descuentoAplicado.empresaAliada ? ` • ${descuentoAplicado.empresaAliada}` : ''}
                </p>
              </div>
            </div>
            {descuentoAplicado.autorizaGratuidad && (
              <span className="inline-flex items-center gap-1 rounded-md bg-emerald-200/80 px-2 py-0.5 text-[10px] font-black text-emerald-900 uppercase">
                <Sparkles className="h-3 w-3" />
                Operación Gratuita
              </span>
            )}
          </div>

          <div className="mt-3 pt-3 border-t border-emerald-200/60 grid grid-cols-3 gap-2 text-center text-xs">
            <div>
              <span className="block text-[10px] font-semibold text-slate-500 uppercase">Tarifa Original</span>
              <span className="font-bold text-slate-700">S/ {descuentoAplicado.tarifaOriginal.toFixed(2)}</span>
            </div>
            <div>
              <span className="block text-[10px] font-semibold text-emerald-700 uppercase">Descuento</span>
              <span className="font-black text-emerald-700">- S/ {descuentoAplicado.importeDescuento.toFixed(2)}</span>
            </div>
            <div>
              <span className="block text-[10px] font-semibold text-slate-800 uppercase">Importe Final</span>
              <span className="font-black text-slate-900 text-sm">S/ {descuentoAplicado.importeFinal.toFixed(2)}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
