import { useCallback, useState } from 'react';
import Swal from 'sweetalert2';
import { FileSpreadsheet, Plus, RotateCcw } from 'lucide-react';
import { faregasCorrelativosSedeApi as api, LIMITE_EXPORTACION, type MovimientoCentral, type ResultadoReinicio, type SerieCentral } from '../../../../services/faregas-correlativos-sede.api';
import { Etiqueta, FiltroFechas, Modal, Paginador, Tabla } from './comun';
import { ModalMovimientoCentral } from './ModalMovimientoCentral';
import { ModalReinicio } from './ModalReinicio';
import { CeldaRecurso, ModalOperacion } from './operaciones';
import { botonPrimario, campo, CLAVES, deRecurso, fechaHora, mensajeError, nombreSerie, numerosDe, pedirMotivo, rango, RECURSOS, useConsulta, useFiltros, type PanelProps } from './utilidades';
import { Button } from '../../../../components/ui/Button';
import { exportarExcelVariasHojas } from '../../../../utils/exportar-excel';
import { hojasKardexCentral } from '../../../../utils/faregas-kardex-central';
import { IconButton } from '../../../../components/ui/IconButton';
import { UserDisplayName } from '../../../../components/ui/UserDisplayName';
import { FilterBar } from '../../../../components/ui/FilterBar';
import { StatusBadge } from '../../../../components/ui/StatusBadge';

const MOVIMIENTOS: Record<MovimientoCentral['tipo'], string> = { RECEPCION: 'Ingreso de proveedor', DISTRIBUCION: 'Distribución a sede', ANULACION: 'Anulación de ingreso', DEVOLUCION: 'Devolución de una sede', RECTIFICACION: 'Rectificación de correlativos', REINICIO: 'Reinicio de ciclo' };
const recorrido = (m: MovimientoCentral) => (m.tipo === 'RECEPCION' ? 'Proveedor → Almacén central' : m.tipo === 'DISTRIBUCION' ? `Almacén central → ${m.destino}`
  : m.tipo === 'DEVOLUCION' ? `${m.destino} → Almacén central` : 'Almacén central');

/** Cuánto entró, cuánto se distribuyó, cuánto queda y qué tiene hoy cada sede, por recurso. */
function ModalDistribucion({ serie, onCerrar }: { serie: SerieCentral; onCerrar: () => void }) {
  const fila = (nombre: string, valores: Record<string, number>, fuerte = false) => (
    <tr key={nombre} className={`border-b border-slate-100 ${fuerte ? 'font-bold' : ''}`}>
      <td className="p-3">{nombre}</td>{CLAVES.map((r) => <td key={r} className="p-3">{valores[r]}</td>)}
    </tr>
  );
  const columnas = CLAVES.map((r) => RECURSOS[r]);
  return (
    <Modal titulo={`Distribución de ${nombreSerie(serie.serie)}`} guardando={false} soloLectura textoGuardar="" onCerrar={onCerrar} onGuardar={onCerrar}>
      <Tabla columnas={['Almacén central', ...columnas]} cargando={false} error="" vacio="" filas={3}>
        {fila('Ingresos del proveedor', serie.ingresos)}{fila('Distribuido a sedes', serie.distribuidos)}{fila('Stock disponible', serie.central, true)}
      </Tabla>
      <Tabla columnas={['Saldo actual por sede', ...columnas]} cargando={false} error="" vacio="No tienes sedes asignadas." filas={serie.sedes.length}>
        {serie.sedes.map((s) => fila(s.sede, s.saldos))}
      </Tabla>
      <p className="text-xs text-slate-500">El saldo de una sede es menor que lo distribuido cuando ya usó, perdió o inutilizó parte del material. Solo se muestran tus sedes.</p>
    </Modal>
  );
}

/** Ciclos de numeración por código DG y reinicios hechos. Los ciclos cerrados conservan sus certificados. */
function CiclosNumeracion({ version }: { version: number }) {
  const { datos, error, cargando } = useConsulta(api.ciclos, version);
  return (
    <section className="space-y-3" aria-label="Ciclos de numeración">
      <h3 className="font-semibold">Ciclos de numeración</h3>
      <Tabla columnas={['Tipo de correlativo', 'Ciclo', 'Estado', 'Certificados', 'Abierto', 'Cerrado', 'Motivo del cierre']} cargando={cargando} error={error} vacio="No hay ciclos registrados." filas={datos?.ciclos.length || 0}>
        {datos?.ciclos.map((c) => {
          // El reinicio que cerró este ciclo es el que abrió el siguiente.
          const siguiente = datos.ciclos.find((x) => x.serie === c.serie && x.numero === c.numero + 1);
          const cierre = siguiente && datos.reinicios.find((r) => r.id === siguiente.reinicioId);
          return (
            <tr key={`${c.serie}-${c.numero}`} className="border-b border-slate-100">
              <td className="p-3 font-bold">{nombreSerie(c.serie)}</td><td className="p-3">{c.numero}</td>
              <td className="p-3"><StatusBadge tono={c.estado === 'ACTIVO' ? 'exito' : 'neutro'}>{c.estado === 'ACTIVO' ? 'Vigente' : 'Cerrado'}</StatusBadge></td>
              <td className="p-3">{c.certificados}</td><td className="whitespace-nowrap p-3 text-xs">{fechaHora(c.abiertoEn)}</td>
              <td className="p-3 text-xs">{c.cerradoEn ? <>{fechaHora(c.cerradoEn)}<span className="block"><UserDisplayName usuario={c.cerradoPor || ''} /></span></> : '-'}</td>
              <td className="max-w-64 p-3 text-xs">{cierre?.motivo || '-'}</td>
            </tr>
          );
        })}
      </Tabla>
    </section>
  );
}

/**
 * Almacén central de correlativos, hojas y stickers. No es una sede: lo que está aquí no sirve para emitir hasta que una sede
 * lo recibe. Aquí solo se registran los ingresos del proveedor; la distribución se hace desde Almacén / Recepción por sede.
 */
export function PanelAlmacenCentral({ catalogo, version, refrescar }: PanelProps) {
  const { filtros, cambiar } = useFiltros();
  const [ingreso, setIngreso] = useState(false);
  const [reinicio, setReinicio] = useState(false);
  const [descargando, setDescargando] = useState(false);
  const [detalle, setDetalle] = useState<SerieCentral | null>(null);
  const [operacion, setOperacion] = useState<MovimientoCentral[] | null>(null);
  const consultar = useCallback(() => api.operacionesCentral(filtros), [filtros]);
  const resumen = useConsulta(api.almacenCentral, version);
  const historial = useConsulta(consultar, version);
  const series = resumen.datos || [];
  const permisos = catalogo.central;

  const anular = async (m: MovimientoCentral) => {
    const motivo = await pedirMotivo('Anular ingreso', 'Se retira del Almacén central todo lo recibido en este registro (correlativos, hojas y stickers). Los movimientos originales se conservan.', 'Anular ingreso');
    if (!motivo) return;
    try {
      await api.anularRecepcionCentral(m.solicitud, motivo);
      refrescar();
    } catch (error) {
      await Swal.fire('No se pudo anular', mensajeError(error), 'error');
    }
  };

  const reiniciado = (r: ResultadoReinicio) => {
    setReinicio(false);
    refrescar();
    void Swal.fire({ icon: 'success', title: r.series.length === 1 ? `Ciclo DG-${r.series[0]} reiniciado correctamente` : 'Ciclos reiniciados correctamente', confirmButtonColor: '#07358F' });
  };

  const descargarKardex = async () => {
    setDescargando(true);
    try {
      const movimientos: MovimientoCentral[] = [];
      for (let pagina = 1, total = 1; movimientos.length < total; pagina += 1) {
        const r = await api.movimientosCentral({ recurso: 'CORRELATIVO', pagina, limite: LIMITE_EXPORTACION });
        if (!r.filas.length) break;
        total = r.total;
        movimientos.push(...r.filas);
      }
      exportarExcelVariasHojas('Kardex_Certificados', hojasKardexCentral(await api.almacenCentral(), movimientos));
    } catch (error) {
      await Swal.fire('No se pudo descargar', mensajeError(error), 'error');
    } finally {
      setDescargando(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-600">Aquí ingresa lo que entrega el proveedor. Para enviarlo a una sede, regístralo en Almacén / Recepción por sede.</p>
        <div className="flex flex-wrap gap-2">
          <Button variante="excel" icono={FileSpreadsheet} onClick={() => { void descargarKardex(); }} disabled={descargando || !series.length}>
            {descargando ? 'Preparando…' : 'Descargar Kardex'}
          </Button>
          {catalogo.ciclos?.reiniciar && <Button variante="destacado" icono={RotateCcw} onClick={() => setReinicio(true)}>Reiniciar correlativos</Button>}
          {permisos?.recibir && <button type="button" onClick={() => setIngreso(true)} className={botonPrimario}><Plus size={16} /> Registrar ingreso</button>}
        </div>
      </div>
      <Tabla columnas={['Tipo de correlativo', 'Ingresos', 'Distribuidos', 'Stock disponible', 'Rangos disponibles', 'Hojas', 'Stickers', 'Acciones']}
        cargando={resumen.cargando} error={resumen.error} vacio="No hay tipos de certificado con numeración." filas={series.length}>
        {series.map((s) => (
          <tr key={s.serie} className="border-b border-slate-100">
            <td className="p-3 font-bold">{nombreSerie(s.serie)}</td>
            <td className="p-3">{s.ingresos.CORRELATIVO}</td>
            <td className="p-3">{s.distribuidos.CORRELATIVO}</td>
            <td className="p-3 font-bold text-fg-azul">{s.central.CORRELATIVO}</td>
            <td className="p-3 font-mono text-xs">{s.tramos.map((x) => rango(x.desde, x.hasta)).join(', ') || '-'}</td>
            <td className="p-3 font-bold">{s.central.HOJA}</td>
            <td className="p-3 font-bold">{s.central.STICKER}</td>
            <td className="p-3">
              <IconButton accion="ver" title="Ver distribución por sede" aria-label={`Ver distribución por sede de ${nombreSerie(s.serie)}`} onClick={() => setDetalle(s)} />
            </td>
          </tr>
        ))}
      </Tabla>
      <section className="space-y-3" aria-label="Movimientos del Almacén central">
        <h3 className="font-semibold">Movimientos del Almacén central</h3>
        <FilterBar>
          <Etiqueta texto="Tipo de correlativo">
            <select value={filtros.serie || ''} onChange={(e) => cambiar({ serie: e.target.value })} className={campo}>
              <option value="">Todos</option>{series.map((s) => <option key={s.serie} value={s.serie}>{nombreSerie(s.serie)}</option>)}
            </select>
          </Etiqueta>
          <Etiqueta texto="Movimiento">
            <select value={filtros.movimiento || ''} onChange={(e) => cambiar({ movimiento: e.target.value })} className={campo}>
              <option value="">Todos</option>{Object.entries(MOVIMIENTOS).map(([clave, nombre]) => <option key={clave} value={clave}>{nombre}</option>)}
            </select>
          </Etiqueta>
          <Etiqueta texto="Recurso">
            <select value={filtros.recurso || ''} onChange={(e) => cambiar({ recurso: e.target.value })} className={campo}>
              <option value="">Todos</option>{CLAVES.map((r) => <option key={r} value={r}>{RECURSOS[r]}</option>)}
            </select>
          </Etiqueta>
          <FiltroFechas filtros={filtros} cambiar={cambiar} />
        </FilterBar>
        <Tabla columnas={['Fecha y hora', 'Tipo', 'Movimiento', 'Números', 'Correlativos', 'Hojas', 'Stickers', 'Origen y destino', 'Usuario', 'Observación', 'Acciones']}
          cargando={historial.cargando} error={historial.error} vacio="No hay movimientos con estos filtros." filas={historial.datos?.filas.length || 0}>
          {historial.datos?.filas.map(({ operacion: clave, movimientos }) => {
            const [m] = movimientos;
            return (
              <tr key={clave} className="border-b border-slate-100">
                <td className="whitespace-nowrap p-3 text-xs">{fechaHora(m.registradoEn)}</td>
                <td className="p-3">{nombreSerie(m.serie)}</td>
                <td className="p-3 font-semibold">{MOVIMIENTOS[m.tipo]}{m.anulado && <span className="block text-xs font-normal text-slate-500">Anulado</span>}</td>
                <td className="whitespace-nowrap p-3 font-mono text-fg-azul">{numerosDe(movimientos)}</td>
                {CLAVES.map((r) => <CeldaRecurso key={r} movimiento={deRecurso(movimientos, r)} />)}
                <td className="p-3 text-xs">{recorrido(m)}</td>
                <td className="p-3 text-xs"><UserDisplayName usuario={m.usuario} /></td>
                <td className="max-w-56 p-3 text-xs">{[m.documento, m.observacion].filter(Boolean).join('. ') || '-'}</td>
                <td className="p-3">
                  <div className="flex gap-2">
                    <IconButton accion="ver" title="Ver detalle" onClick={() => setOperacion(movimientos)} />
                    {permisos?.recibir && m.tipo === 'RECEPCION' && !m.anulado && (
                      <IconButton accion="anular" title="Anular ingreso" onClick={() => { void anular(m); }} />
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </Tabla>
        {historial.datos && <Paginador pagina={historial.datos.pagina} limite={historial.datos.limite} total={historial.datos.total} onChange={(pagina) => cambiar({ pagina })} />}
      </section>
      {catalogo.ciclos?.instalado && <CiclosNumeracion version={version} />}
      {reinicio && <ModalReinicio onCerrar={() => setReinicio(false)} onListo={reiniciado} />}
      {ingreso && <ModalMovimientoCentral accion="recibir" catalogo={catalogo} series={series} onCerrar={() => setIngreso(false)} onListo={() => { setIngreso(false); refrescar(); }} />}
      {detalle && <ModalDistribucion serie={detalle} onCerrar={() => setDetalle(null)} />}
      {operacion && <ModalOperacion titulo={`${MOVIMIENTOS[operacion[0].tipo]} ${nombreSerie(operacion[0].serie)}`} movimientos={operacion} onCerrar={() => setOperacion(null)} />}
    </div>
  );
}
