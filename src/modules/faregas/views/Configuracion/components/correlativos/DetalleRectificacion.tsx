import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, RefreshCw, FileSpreadsheet } from 'lucide-react';
import { exportarExcel } from '../../../../utils/exportar-excel';
import { nombreArchivo } from '../../../../utils/nombre-archivo';
import { faregasCorrelativosSedeApi as api, type EstadoDocumentoRectificacion, type ProgresoRectificacion, type ViaDocumento } from '../../../../services/faregas-correlativos-sede.api';
import { Paginador, Tabla } from './comun';
import { botonPrimario, botonSecundario, fechaHora, mensajeError, nombreSerie, rango, useConsulta } from './utilidades';
import { IconButton } from '../../../../components/ui/IconButton';
import { UserDisplayName } from '../../../../components/ui/UserDisplayName';
import { nombreUsuario } from '../../../../utils/nombres-usuario';
import { Button } from '../../../../components/ui/Button';
import { Alert } from '../../../../components/ui/Alert';

const ESTADOS: Record<EstadoDocumentoRectificacion, { texto: string; clase: string }> = {
  PENDIENTE: { texto: 'Pendiente', clase: 'text-slate-600' },
  EN_PROCESO: { texto: 'Esperando respuesta', clase: 'text-amber-800' },
  RESUELTO: { texto: 'Resuelto', clase: 'text-green-700' },
  ERROR: { texto: 'Con error', clase: 'text-red-700' },
  REQUIERE_INTERVENCION: { texto: 'Requiere atención', clase: 'text-red-700' },
};
const VIAS: Record<ViaDocumento, string> = { NINGUNA: 'No requería nada', ANULACION: 'Anulación', NOTA_CREDITO: 'Nota de crédito', MANUAL: 'Se resuelve aparte' };
const MOVIMIENTOS: Record<string, string> = { RECTIFICACION: 'Retiro por rectificación', RECEPCION: 'Ingreso corregido', DISTRIBUCION: 'Distribución a sede' };
const COLUMNAS_EXCEL = [
  { header: 'Certificado', key: 'numero', width: 20 }, { header: 'Sede', key: 'sede', width: 22 }, { header: 'Comprobante', key: 'comprobante', width: 20 },
  { header: 'Qué correspondía', key: 'via', width: 20 }, { header: 'Estado', key: 'estado', width: 20 }, { header: 'Nota de crédito', key: 'notaCredito', width: 20 },
  { header: 'Solicitud', key: 'solicitudId', width: 12 }, { header: 'Detalle', key: 'mensaje', width: 60 }, { header: 'Última actualización', key: 'fecha', width: 22 },
];
const FILAS = 50;

/** Avance de una rectificación, documento por documento. Se puede cerrar y volver: el servidor recuerda dónde quedó. */
export function DetalleRectificacion({ id, iniciar, nombreTipo, onVolver }: {
  id: number; iniciar: boolean; nombreTipo: (clave: string) => string | undefined; onVolver: () => void;
}) {
  const [version, setVersion] = useState(0);
  const [avance, setAvance] = useState<ProgresoRectificacion | null>(null);
  const [procesando, setProcesando] = useState(false);
  const [aviso, setAviso] = useState('');
  const [pagina, setPagina] = useState(1);
  const activo = useRef(true);
  const enCurso = useRef(false);
  const consultar = useCallback(() => api.rectificacion(id), [id]);
  const { datos: r, error } = useConsulta(consultar, version);

  const procesar = useCallback(async (opciones: { reintentar?: boolean; documentoId?: number } = {}) => {
    if (enCurso.current) return;
    enCurso.current = true;
    setProcesando(true);
    setAviso('');
    try {
      let respuesta = await api.procesarRectificacion(id, opciones);
      setAvance(respuesta.progreso);
      while (activo.current && respuesta.estado === 'EN_PROCESO' && respuesta.progreso.pendientes > 0 && respuesta.procesados > 0) {
        respuesta = await api.procesarRectificacion(id);
        setAvance(respuesta.progreso);
      }
      if (respuesta.error) setAviso(respuesta.error.mensaje);
    } catch (fallo) {
      setAviso(mensajeError(fallo));
    } finally {
      enCurso.current = false;
      if (activo.current) {
        setProcesando(false);
        setVersion((v) => v + 1);
      }
    }
  }, [id]);

  useEffect(() => {
    activo.current = true;
    // Recién confirmada: se empieza a procesar sin otro clic, porque la confirmación ya lo autorizó.
    if (iniciar) void Promise.resolve().then(() => procesar());
    return () => { activo.current = false; };
  }, [iniciar, procesar]);

  if (!r) {
    return error ? <Alert tipo="error">{error}</Alert> : <p className="p-8 text-center text-slate-500">Cargando...</p>;
  }
  const p = (procesando && avance) || r.progreso;
  const porcentaje = p.total ? Math.round((p.resueltos / p.total) * 100) : 100;
  const fallidos = p.errores + p.intervencion;
  const corrimiento = r.nuevo.desde - r.original.desde;
  const exportar = () => exportarExcel(
    nombreArchivo('Rectificacion_Correlativos', `DG-${r.serie}`, `${r.original.desde}-${r.original.hasta}`, 'a', `${r.nuevo.desde}-${r.nuevo.hasta}`), 'Documentos', COLUMNAS_EXCEL,
    r.documentos.map((d) => ({ ...d, via: VIAS[d.via], estado: ESTADOS[d.estado].texto, fecha: fechaHora(d.actualizadoEn) })));

  return (
    <div className="space-y-4">
      <button type="button" onClick={onVolver} className={botonSecundario}><ArrowLeft size={16} /> Volver</button>
      <section aria-label="Resumen de la rectificación" className="space-y-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold">{nombreSerie(r.serie, nombreTipo(r.tipoCertificado))}: {rango(r.original.desde, r.original.hasta)} pasa a {rango(r.nuevo.desde, r.nuevo.hasta)}</h3>
            <p className="text-sm text-slate-600">{r.motivo}</p>
            <p className="text-xs text-slate-500">
              Registrada por <UserDisplayName usuario={r.usuario} /> el {fechaHora(r.creadaEn)}{r.completadaEn && ` · Completada por ${nombreUsuario(r.completadaPor)} el ${fechaHora(r.completadaEn)}`}
            </p>
          </div>
          <b className={r.estado === 'COMPLETADA' ? 'text-green-700' : 'text-amber-800'}>{r.estado === 'COMPLETADA' ? 'Completada' : 'En proceso'}</b>
        </div>
        {p.total > 0 && (
          <div className="space-y-1">
            <div role="progressbar" aria-label="Documentos resueltos" aria-valuemin={0} aria-valuemax={100} aria-valuenow={porcentaje} className="h-3 overflow-hidden rounded-full bg-slate-200">
              <div className="h-full bg-fg-azul transition-all" style={{ width: `${porcentaje}%` }} />
            </div>
            <p aria-live="polite" className="text-sm text-slate-600">
              {p.resueltos} de {p.total} resueltos
              {p.pendientes > 0 && `, ${p.pendientes} pendientes`}{p.enProceso > 0 && `, ${p.enProceso} esperando respuesta`}{fallidos > 0 && `, ${fallidos} por revisar`}.
            </p>
          </div>
        )}
        {(aviso || (!procesando && r.error)) && <Alert tipo="error">{aviso || r.error}</Alert>}
        {r.estado === 'EN_PROCESO' && (
          <>
            <p className="text-sm text-slate-600">El rango corregido entra al inventario cuando todos los documentos estén resueltos. Puedes salir y continuar después.</p>
            <div className="flex flex-wrap gap-3">
              <button type="button" disabled={procesando} onClick={() => { void procesar(); }} className={botonPrimario}>
                <RefreshCw size={16} className={procesando ? 'animate-spin' : ''} /> {procesando ? 'Procesando...' : p.pendientes ? 'Continuar' : 'Actualizar estado'}
              </button>
              {fallidos > 0 && <button type="button" disabled={procesando} onClick={() => { void procesar({ reintentar: true }); }} className={botonSecundario}>Reintentar los que fallaron</button>}
            </div>
          </>
        )}
      </section>
      <Tabla columnas={['Ubicación', 'Rango original', 'Consumidos', 'Retirados', 'Rango corregido']} cargando={false} error="" vacio="" filas={r.tramos.length}>
        {r.tramos.map((t) => (
          <tr key={`${t.plantaKey}-${t.desde}`} className="border-b border-slate-100">
            <td className="p-3 font-bold">{t.sede}</td>
            <td className="p-3 font-mono">{rango(t.desde, t.hasta)}</td>
            <td className="p-3">{t.consumidos}</td>
            <td className="p-3">{t.retirados}</td>
            <td className="p-3 font-mono">{r.estado !== 'COMPLETADA' ? 'Pendiente' : r.destino === 'CENTRAL' ? 'Almacén central' : rango(t.desde + corrimiento, t.hasta + corrimiento)}</td>
          </tr>
        ))}
      </Tabla>
      {r.documentos.length > 0 && (
        <section className="space-y-3" aria-label="Documentos de la rectificación">
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-semibold">Certificados y comprobantes</h3>
            <Button variante="excel" icono={FileSpreadsheet} onClick={() => { void exportar(); }}>Exportar Excel</Button>
          </div>
          <Tabla columnas={['Certificado', 'Sede', 'Comprobante', 'Qué corresponde', 'Estado', 'Detalle', 'Solicitud', '']} cargando={false} error="" vacio="" filas={r.documentos.length}>
            {r.documentos.slice((pagina - 1) * FILAS, pagina * FILAS).map((d) => (
              <tr key={d.id} className="border-b border-slate-100">
                <td className="whitespace-nowrap p-3 font-mono font-bold">{d.numero}</td>
                <td className="p-3">{d.sede}</td>
                <td className="whitespace-nowrap p-3">{d.comprobante || 'Sin comprobante'}{d.notaCredito && <span className="block text-xs text-slate-500">Nota {d.notaCredito}</span>}</td>
                <td className="p-3">{VIAS[d.via]}</td>
                <td className={`p-3 font-bold ${ESTADOS[d.estado].clase}`}>{ESTADOS[d.estado].texto}</td>
                <td className="max-w-72 p-3 text-xs">{d.mensaje || '-'}</td>
                <td className="p-3 text-xs">{d.solicitudId || '-'}</td>
                <td className="p-3">
                  {['ERROR', 'REQUIERE_INTERVENCION'].includes(d.estado) && (
                    <IconButton accion="actualizar" title={`Reintentar ${d.numero}`} disabled={procesando} onClick={() => { void procesar({ reintentar: true, documentoId: d.id }); }} />
                  )}
                </td>
              </tr>
            ))}
          </Tabla>
          <Paginador pagina={pagina} limite={FILAS} total={r.documentos.length} onChange={setPagina} />
        </section>
      )}
      <section className="space-y-3" aria-label="Movimientos de la rectificación">
        <h3 className="font-semibold">Movimientos en el Kardex</h3>
        <Tabla columnas={['Fecha y hora', 'Lugar', 'Movimiento', 'Entrada', 'Salida', 'Saldo', 'Números', 'Usuario']} cargando={false} error="" vacio="Todavía no hay movimientos." filas={r.movimientos.length}>
          {r.movimientos.map((m, i) => (
            <tr key={i} className="border-b border-slate-100">
              <td className="whitespace-nowrap p-3 text-xs">{fechaHora(m.registradoEn)}</td>
              <td className="p-3 font-bold">{m.lugar}</td>
              <td className="p-3">{MOVIMIENTOS[m.tipo] || m.tipo}</td>
              <td className="p-3 text-green-700">{m.entrada || '-'}</td>
              <td className="p-3 text-red-700">{m.salida || '-'}</td>
              <td className="p-3 font-bold">{m.saldo}</td>
              <td className="whitespace-nowrap p-3 font-mono">{rango(m.desde, m.hasta)}</td>
              <td className="p-3 text-xs"><UserDisplayName usuario={m.usuario} /></td>
            </tr>
          ))}
        </Tabla>
      </section>
      <details className="rounded-xl border border-slate-200 bg-white p-4 text-sm shadow-sm">
        <summary className="cursor-pointer font-semibold">Historial ({r.eventos.length})</summary>
        <ul className="mt-3 space-y-1">
          {r.eventos.map((e) => <li key={e.id}><span className="text-xs text-slate-500">{fechaHora(e.registradoEn)}, <UserDisplayName usuario={e.usuario} />:</span> {e.numero && <b>{e.numero}. </b>}{e.detalle || e.evento}</li>)}
        </ul>
      </details>
    </div>
  );
}
