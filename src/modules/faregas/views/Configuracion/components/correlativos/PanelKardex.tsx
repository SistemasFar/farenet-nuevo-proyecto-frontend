import { useCallback, useState } from 'react';
import { SlidersHorizontal, FileSpreadsheet } from 'lucide-react';
import Swal from 'sweetalert2';
import { exportarExcel } from '../../../../utils/exportar-excel';
import { nombreArchivo } from '../../../../utils/nombre-archivo';
import {
  faregasCorrelativosSedeApi as api, LIMITE_EXPORTACION, MIXTO,
  type CatalogoCorrelativos, type Movimiento, type OrigenMovimiento, type Recurso, type TipoAjuste, type TipoMovimiento,
} from '../../../../services/faregas-correlativos-sede.api';
import { Etiqueta, FiltroFechas, Modal, Paginador, Tabla } from './comun';
import { CeldaRecurso, ModalOperacion } from './operaciones';
import { botonPrimario, campo, CLAVES, codigoError, deRecurso, fechaHora, filtrosArchivo, mensajeError, nombreSerie, numerosDe, pedirMotivo, useConsulta, useFiltros, type PanelProps } from './utilidades';
import { IconButton } from '../../../../components/ui/IconButton';
import { UserDisplayName } from '../../../../components/ui/UserDisplayName';
import { nombreUsuario } from '../../../../utils/nombres-usuario';
import { Button } from '../../../../components/ui/Button';
import { FilterBar } from '../../../../components/ui/FilterBar';

const MOVIMIENTOS: Record<TipoMovimiento, string> = {
  RECEPCION: 'Recepción', SALDO_INICIAL: 'Saldo inicial', CONSUMO: 'Consumo', ANULACION: 'Anulación de certificado', AJUSTE: 'Ajuste',
  PERDIDA: 'Pérdida', DETERIORO: 'Deterioro', INUTILIZACION: 'Inutilización', CIERRE: 'Cierre de rango', COMPENSACION: 'Compensación', RECTIFICACION: 'Rectificación de correlativos',
};
const RECURSOS: Record<Recurso, string> = { CORRELATIVO: 'Correlativo', HOJA: 'Hoja', STICKER: 'Sticker' };
const ORIGENES: Record<OrigenMovimiento, string> = {
  EMISION: 'Emisión original', RECTIFICACION: 'Rectificación', DUPLICADO: 'Duplicado', INUTILIZACION: 'Inutilización', AJUSTE: 'Ajuste autorizado',
};
const COMPENSABLES: TipoMovimiento[] = ['AJUSTE', 'PERDIDA', 'DETERIORO', 'INUTILIZACION'];

const nombreMovimiento = (m: Movimiento) => (m.tipo === 'COMPENSACION' && m.conCentral ? 'Anulación de recepción' : MOVIMIENTOS[m.tipo]);
const recorrido = (m: Movimiento) => (!m.conCentral ? m.sede : m.tipo === 'COMPENSACION' ? `${m.sede} → Almacén central` : `Almacén central → ${m.sede}`);

const COLUMNAS_EXCEL = [
  { key: 'fecha', header: 'Fecha y hora', width: 20 }, { key: 'sede', header: 'Sede', width: 20 }, { key: 'tipo', header: 'Tipo de certificado', width: 30 },
  { key: 'dg', header: 'Código DG', width: 12 }, { key: 'recurso', header: 'Recurso', width: 14 }, { key: 'movimiento', header: 'Movimiento', width: 24 },
  { key: 'origen', header: 'Origen', width: 20 },
  { key: 'entrada', header: 'Entrada', width: 10 }, { key: 'salida', header: 'Salida', width: 10 }, { key: 'anterior', header: 'Saldo anterior', width: 14 },
  { key: 'posterior', header: 'Saldo posterior', width: 14 }, { key: 'desde', header: 'Número inicial', width: 14 }, { key: 'hasta', header: 'Número final', width: 14 },
  { key: 'certificado', header: 'Certificado', width: 22 }, { key: 'certificadoAnterior', header: 'Certificado anterior', width: 22 },
  { key: 'reemplazadoPor', header: 'Reemplazado por', width: 22 }, { key: 'documento', header: 'Documento', width: 18 }, { key: 'motivo', header: 'Motivo', width: 34 },
  { key: 'responsable', header: 'Responsable de recepción', width: 28 }, { key: 'usuario', header: 'Usuario', width: 28 },
];

function ModalAjuste({ catalogo, plantaKey, onCerrar, onListo }: { catalogo: CatalogoCorrelativos; plantaKey: string; onCerrar: () => void; onListo: () => void }) {
  const [form, setForm] = useState({
    plantaKey, serie: '', recurso: 'CORRELATIVO' as Recurso, tipo: 'INUTILIZACION' as TipoAjuste,
    desde: '', hasta: '', cantidad: '', documento: '', motivo: '',
  });
  const [idempotencia] = useState(() => crypto.randomUUID());
  const [guardando, setGuardando] = useState(false);
  const cambiar = (clave: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [clave]: e.target.value });
  const correlativo = form.recurso === 'CORRELATIVO';

  const guardar = async (aceptarReservasAfectadas = false): Promise<void> => {
    if (!form.plantaKey || !form.serie || !form.motivo.trim() || (correlativo ? !form.desde : !form.cantidad)) {
      await Swal.fire('Faltan datos', 'Completa la sede, el tipo de certificado, la cantidad o los números, y el motivo.', 'warning');
      return;
    }
    setGuardando(true);
    try {
      const r = await api.ajustar({
        plantaKey: form.plantaKey, serie: form.serie, recurso: form.recurso, tipo: form.tipo, motivo: form.motivo, documento: form.documento,
        idempotencia, aceptarReservasAfectadas,
        ...(form.tipo === 'AJUSTE' ? { sentido: 'SALIDA' as const } : {}),
        ...(correlativo ? { numeroDesde: Number(form.desde), numeroHasta: Number(form.hasta || form.desde) } : { cantidad: Number(form.cantidad) }),
      });
      onListo();
      if (r.degradadas) await Swal.fire('Movimiento registrado', `${r.degradadas} certificado(s) ya cobrado(s) quedaron pendientes de correlativo hasta la próxima recepción.`, 'warning');
    } catch (error) {
      setGuardando(false);
      if (codigoError(error) === 'AJUSTE_AFECTA_RESERVAS' && !aceptarReservasAfectadas) {
        const r = await Swal.fire({
          title: 'Hay certificados cobrados que usan este stock', icon: 'warning', showCancelButton: true, reverseButtons: true, focusCancel: true,
          text: 'Si continúas, algunos certificados ya cobrados quedarán pendientes hasta que registres una nueva recepción.',
          confirmButtonText: 'Registrar de todos modos', cancelButtonText: 'Cancelar', confirmButtonColor: '#07358F',
        });
        if (r.isConfirmed) await guardar(true);
        return;
      }
      await Swal.fire('No se pudo registrar', mensajeError(error), 'error');
    }
  };

  return (
    <Modal titulo="Registrar ajuste" guardando={guardando} textoGuardar="Registrar" onCerrar={onCerrar} onGuardar={() => { void guardar(); }}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Etiqueta texto="Sede">
          <select value={form.plantaKey} onChange={cambiar('plantaKey')} className={campo}>
            <option value="">Selecciona la sede</option>
            {catalogo.sedes.map((s) => <option key={s.key} value={s.key}>{s.nombre}</option>)}
          </select>
        </Etiqueta>
        <Etiqueta texto="Recurso">
          <select value={form.recurso} onChange={cambiar('recurso')} className={campo}>
            {Object.entries(RECURSOS).map(([clave, nombre]) => <option key={clave} value={clave}>{nombre}</option>)}
          </select>
        </Etiqueta>
        <Etiqueta texto="Tipo de certificado">
          <select value={form.serie} onChange={cambiar('serie')} className={campo}>
            <option value="">Selecciona el tipo</option>
            {catalogo.tipos.map((t) => <option key={t.clave} value={t.codigo}>{nombreSerie(t.codigo, t.nombre)}</option>)}
            {correlativo && <option value={MIXTO}>Mixto histórico</option>}
          </select>
        </Etiqueta>
        <Etiqueta texto="Movimiento">
          <select value={form.tipo} onChange={cambiar('tipo')} className={campo}>
            {COMPENSABLES.map((t) => <option key={t} value={t}>{MOVIMIENTOS[t]}</option>)}
          </select>
        </Etiqueta>
        {correlativo ? (
          <>
            <Etiqueta texto="Desde el número"><input type="number" min={1} value={form.desde} onChange={cambiar('desde')} className={campo} /></Etiqueta>
            <Etiqueta texto="Hasta el número"><input type="number" min={1} placeholder="El mismo" value={form.hasta} onChange={cambiar('hasta')} className={campo} /></Etiqueta>
          </>
        ) : (
          <Etiqueta texto="Cantidad"><input type="number" min={1} value={form.cantidad} onChange={cambiar('cantidad')} className={campo} /></Etiqueta>
        )}
      </div>
      {correlativo && <p className="text-xs text-slate-500">Los números indicados no se usarán en ningún certificado. Solo se aceptan números que aún no se entregaron.</p>}
      <p className="text-xs text-slate-500">Un ajuste siempre descuenta. Para sumar material a la sede, recíbelo del Almacén central.</p>
      <Etiqueta texto="Documento"><input value={form.documento} onChange={cambiar('documento')} className={campo} /></Etiqueta>
      <Etiqueta texto="Motivo"><textarea rows={2} value={form.motivo} onChange={cambiar('motivo')} className={campo} /></Etiqueta>
    </Modal>
  );
}

export function PanelKardex({ catalogo, plantaKey, version, refrescar, serieInicial }: PanelProps) {
  const { filtros, cambiar } = useFiltros(serieInicial ? { serie: serieInicial } : {});
  const [ajuste, setAjuste] = useState(false);
  const [operacion, setOperacion] = useState<Movimiento[] | null>(null);
  const consultar = useCallback(() => api.operaciones({ ...filtros, plantaKey }), [filtros, plantaKey]);
  const { datos, error, cargando } = useConsulta(consultar, version);

  const compensar = async (m: Movimiento) => {
    const motivo = m.devolvible
      ? await pedirMotivo('Anular recepción', `${m.entrada} ${RECURSOS[m.recurso].toLowerCase()}(s) salen de ${m.sede} y vuelven al Almacén central. El movimiento original se conserva.`, 'Anular recepción')
      : await pedirMotivo('Anular movimiento', 'El movimiento original se conserva y se registra otro que lo compensa.', 'Anular movimiento');
    if (!motivo) return;
    try {
      await api.compensar(m.id, motivo);
      setOperacion(null);
      refrescar();
    } catch (fallo) {
      await Swal.fire('No se pudo anular', mensajeError(fallo), 'error');
    }
  };

  /** Una recepción con rango se anula completa desde Almacén / Recepción por sede; aquí, los ajustes y el material suelto. */
  const anulacion = (m: Movimiento) => (catalogo.permisos.compensar && (m.devolvible || COMPENSABLES.includes(m.tipo)) && !m.compensado
    ? { titulo: m.devolvible ? 'Anular recepción' : 'Anular movimiento', accion: () => { void compensar(m); } } : null);

  const exportar = async () => {
    try {
      const { filas, total } = await api.movimientos({ ...filtros, plantaKey, pagina: 1, limite: LIMITE_EXPORTACION });
      exportarExcel(nombreArchivo('Kardex_Correlativos', ...filtrosArchivo(filtros, plantaKey, catalogo)), 'Kardex', COLUMNAS_EXCEL, filas.map((m) => ({
        fecha: fechaHora(m.registradoEn), sede: m.sede, tipo: m.serie === MIXTO ? 'Mixto histórico' : m.tipoNombre, dg: m.serie === MIXTO ? '' : m.serie,
        recurso: RECURSOS[m.recurso], movimiento: MOVIMIENTOS[m.tipo], origen: m.origen ? ORIGENES[m.origen] : '', entrada: m.entrada, salida: m.salida, anterior: m.saldoAnterior,
        posterior: m.saldoPosterior, desde: m.numeroDesde, hasta: m.numeroHasta, certificado: m.numeroCertificado,
        certificadoAnterior: m.numeroAnterior, reemplazadoPor: m.reemplazadoPor, documento: m.documento,
        motivo: m.motivo, responsable: m.responsable, usuario: nombreUsuario(m.usuario),
      })));
      if (total > filas.length) await Swal.fire('Exportación parcial', `Se exportaron ${filas.length} de ${total} movimientos. Reduce el período para descargar el resto.`, 'warning');
    } catch (fallo) {
      await Swal.fire('No se pudo exportar', mensajeError(fallo), 'error');
    }
  };

  return (
    <div className="space-y-4">
      <FilterBar>
        <Etiqueta texto="Movimiento">
          <select value={filtros.movimiento || ''} onChange={(e) => cambiar({ movimiento: e.target.value })} className={campo}>
            <option value="">Todos</option>
            {Object.entries(MOVIMIENTOS).map(([clave, nombre]) => <option key={clave} value={clave}>{nombre}</option>)}
          </select>
        </Etiqueta>
        <Etiqueta texto="Origen">
          <select value={filtros.origen || ''} onChange={(e) => cambiar({ origen: e.target.value })} className={campo}>
            <option value="">Todos</option>
            {Object.entries(ORIGENES).map(([clave, nombre]) => <option key={clave} value={clave}>{nombre}</option>)}
          </select>
        </Etiqueta>
        <Etiqueta texto="Recurso">
          <select value={filtros.recurso || ''} onChange={(e) => cambiar({ recurso: e.target.value })} className={campo}>
            <option value="">Todos</option>
            {Object.entries(RECURSOS).map(([clave, nombre]) => <option key={clave} value={clave}>{nombre}</option>)}
          </select>
        </Etiqueta>
        <FiltroFechas filtros={filtros} cambiar={cambiar} />
        <div className="flex-1" />
        <Button variante="excel" icono={FileSpreadsheet} onClick={() => { void exportar(); }}>Exportar Excel</Button>
        {catalogo.permisos.ajustar && (
          <button type="button" onClick={() => setAjuste(true)} className={botonPrimario}><SlidersHorizontal size={16} /> Registrar ajuste</button>
        )}
      </FilterBar>
      <Tabla columnas={['Fecha y hora', 'Tipo', 'Movimiento', 'Números', 'Correlativos', 'Hojas', 'Stickers', 'Origen y destino', 'Usuario', 'Observación', 'Acciones']}
        cargando={cargando} error={error} vacio="No hay movimientos con estos filtros." filas={datos?.filas.length || 0}>
        {datos?.filas.map(({ operacion: clave, movimientos }) => {
          const m = deRecurso(movimientos, 'CORRELATIVO') ?? movimientos[0];
          // Con varios recursos anulables por separado, cada uno tiene su botón en el detalle.
          const anulables = movimientos.map(anulacion).filter((a) => a !== null);
          return (
            <tr key={clave} className="border-b border-slate-100">
              <td className="whitespace-nowrap p-3 text-xs">{fechaHora(m.registradoEn)}</td>
              <td className="p-3">{nombreSerie(m.serie, m.tipoNombre)}</td>
              <td className="p-3 font-semibold">
                {nombreMovimiento(m)}
                {m.tipo === 'CONSUMO' && m.origen && <span className="block text-xs font-normal text-slate-500">{ORIGENES[m.origen]}</span>}
                {movimientos.every((x) => x.compensado) && <span className="block text-xs font-normal text-slate-500">Anulado</span>}
              </td>
              <td className="whitespace-nowrap p-3 font-mono text-fg-azul">{numerosDe(movimientos)}</td>
              {CLAVES.map((r) => <CeldaRecurso key={r} movimiento={deRecurso(movimientos, r)} />)}
              <td className="p-3 text-xs">{recorrido(m)}</td>
              <td className="p-3 text-xs"><UserDisplayName usuario={m.usuario} /></td>
              <td className="max-w-56 p-3 text-xs">
                {[m.numeroCertificado, m.documento, m.motivo].filter(Boolean).join('. ') || '-'}
                {m.numeroAnterior && <span className="block text-slate-500">Reemplaza al {m.numeroAnterior}</span>}
                {m.reemplazadoPor && <span className="block font-semibold text-red-700">Anulado, lo reemplaza el {m.reemplazadoPor}</span>}
                {m.responsable && m.tipo === 'RECEPCION' && <span className="block text-slate-500">Recibió {m.responsable}</span>}
              </td>
              <td className="p-3">
                <div className="flex gap-2">
                  <IconButton accion="ver" title="Ver detalle" onClick={() => setOperacion(movimientos)} />
                  {anulables.length === 1 && (
                    <IconButton accion="anular" title={anulables[0].titulo} onClick={anulables[0].accion} />
                  )}
                </div>
              </td>
            </tr>
          );
        })}
      </Tabla>
      {datos && <Paginador pagina={datos.pagina} limite={datos.limite} total={datos.total} onChange={(pagina) => cambiar({ pagina })} />}
      {ajuste && <ModalAjuste catalogo={catalogo} plantaKey={plantaKey} onCerrar={() => setAjuste(false)} onListo={() => { setAjuste(false); refrescar(); }} />}
      {operacion && <ModalOperacion titulo={`${nombreMovimiento(operacion[0])} ${nombreSerie(operacion[0].serie)}`} movimientos={operacion} anular={anulacion} onCerrar={() => setOperacion(null)} />}
    </div>
  );
}

export function PanelHistorial({ plantaKey, version }: PanelProps) {
  const { filtros, cambiar } = useFiltros();
  const consultarReservas = useCallback(() => api.reservas({ plantaKey }), [plantaKey]);
  const consultarEventos = useCallback(() => api.eventos({ ...filtros, plantaKey }), [filtros, plantaKey]);
  const reservas = useConsulta(consultarReservas, version);
  const eventos = useConsulta(consultarEventos, version);
  const [paginaReemplazos, setPaginaReemplazos] = useState(1);
  const consultarReemplazos = useCallback(() => api.reemplazos({
    plantaKey, desde: filtros.desde, hasta: filtros.hasta, pagina: paginaReemplazos,
  }), [plantaKey, filtros.desde, filtros.hasta, paginaReemplazos]);
  const reemplazos = useConsulta(consultarReemplazos, version);
  const cambiarFechas: typeof cambiar = (cambio) => { setPaginaReemplazos(1); cambiar(cambio); };
  return (
    <div className="space-y-6">
      <section className="space-y-3">
        <h3 className="text-base font-bold text-slate-800">Certificados con correlativo reservado</h3>
        <Tabla columnas={['Sede', 'Operación', 'Tipo', 'Situación', 'Desde', 'Observación']}
          cargando={reservas.cargando} error={reservas.error} vacio="No hay correlativos reservados." filas={reservas.datos?.length || 0}>
          {reservas.datos?.map((r) => (
            <tr key={r.id} className="border-b border-slate-100">
              <td className="p-3 font-bold">{r.sede}</td>
              <td className="p-3">{r.certificadoId}{r.duplicadoId && <span className="block text-xs text-slate-500">Duplicado cobrado</span>}</td>
              <td className="p-3">{nombreSerie(r.serie)}</td>
              <td className={`p-3 font-bold ${r.estado === 'PENDIENTE' ? 'text-red-700' : 'text-slate-700'}`}>{r.estado === 'PENDIENTE' ? 'Cobrado, sin correlativo' : 'Reservado'}</td>
              <td className="p-3 text-xs">{fechaHora(r.creadaEn)}</td>
              <td className="p-3 text-xs text-amber-800">{r.borradorVencido && r.cobrada ? 'Borrador vencido con cobro o comprobante: requiere regularizar el pago o emitir.' : '-'}</td>
            </tr>
          ))}
        </Tabla>
      </section>
      <section className="space-y-3">
        <FilterBar>
          <h3 className="flex-1 text-base font-bold text-slate-800">Certificados reemplazados</h3>
          <FiltroFechas filtros={filtros} cambiar={cambiarFechas} />
        </FilterBar>
        <Tabla columnas={['Fecha y hora', 'Sede', 'Tipo', 'Anulado por reemplazo', 'Certificado nuevo', 'Origen', 'Motivo', 'Usuario']}
          cargando={reemplazos.cargando} error={reemplazos.error} vacio="No hay certificados reemplazados en este período." filas={reemplazos.datos?.filas.length || 0}>
          {reemplazos.datos?.filas.map((m) => (
            <tr key={m.id} className="border-b border-slate-100">
              <td className="whitespace-nowrap p-3 text-xs">{fechaHora(m.registradoEn)}</td>
              <td className="p-3 font-bold">{m.sede}</td>
              <td className="p-3">
                {nombreSerie(m.codigoDg, m.tipoNombre)}
                {m.serie === MIXTO && <span className="block text-xs text-slate-500">Número del rango mixto</span>}
              </td>
              <td className="whitespace-nowrap p-3 font-mono text-red-700">{m.numeroAnterior}</td>
              <td className="whitespace-nowrap p-3 font-mono font-bold text-fg-azul">{m.numeroNuevo}</td>
              <td className="p-3">{ORIGENES[m.origen]}</td>
              <td className="max-w-64 p-3 text-xs">{m.motivo}</td>
              <td className="p-3 text-xs"><UserDisplayName usuario={m.usuario} /></td>
            </tr>
          ))}
        </Tabla>
        {reemplazos.datos && <Paginador pagina={reemplazos.datos.pagina} limite={reemplazos.datos.limite} total={reemplazos.datos.total} onChange={setPaginaReemplazos} />}
      </section>
      <section className="space-y-3">
        <h3 className="text-base font-bold text-slate-800">Cambios realizados</h3>
        <Tabla columnas={['Fecha y hora', 'Sede', 'Cambio', 'Usuario']}
          cargando={eventos.cargando} error={eventos.error} vacio="No hay cambios en este período." filas={eventos.datos?.filas.length || 0}>
          {eventos.datos?.filas.map((e) => (
            <tr key={e.id} className="border-b border-slate-100">
              <td className="whitespace-nowrap p-3 text-xs">{fechaHora(e.registradoEn)}</td>
              <td className="p-3 font-bold">{e.sede || 'Todas'}</td>
              <td className="p-3">{e.mensaje || e.evento}</td>
              <td className="p-3 text-xs"><UserDisplayName usuario={e.usuario} /></td>
            </tr>
          ))}
        </Tabla>
        {eventos.datos && <Paginador pagina={eventos.datos.pagina} limite={eventos.datos.limite} total={eventos.datos.total} onChange={(pagina) => cambiar({ pagina })} />}
      </section>
    </div>
  );
}
