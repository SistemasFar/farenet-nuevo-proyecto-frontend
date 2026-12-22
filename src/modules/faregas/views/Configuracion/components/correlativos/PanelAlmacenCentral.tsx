import { useCallback, useState } from 'react';
import Swal from 'sweetalert2';
import { Plus, Send, Undo2 } from 'lucide-react';
import { faregasCorrelativosSedeApi as api, type MovimientoCentral } from '../../../../services/faregas-correlativos-sede.api';
import { Etiqueta, FiltroFechas, Paginador, Tabla } from './comun';
import { ModalMovimientoCentral } from './ModalMovimientoCentral';
import { botonIcono, botonPrimario, botonSecundario, campo, CLAVES, fechaHora, mensajeError, nombreSerie, pedirMotivo, rango, RECURSOS, useConsulta, useFiltros, type PanelProps } from './utilidades';

const MOVIMIENTOS: Record<MovimientoCentral['tipo'], string> = { RECEPCION: 'Recepción general', DISTRIBUCION: 'Distribución a sede', ANULACION: 'Anulación de recepción', DEVOLUCION: 'Devolución de una sede', RECTIFICACION: 'Rectificación de correlativos' };

/**
 * Almacén central de correlativos, hojas y stickers. No es una sede: lo que está aquí no sirve para emitir hasta que se
 * distribuye. Cada unidad figura en un solo lugar, así que el total es la suma del central y las sedes.
 */
export function PanelAlmacenCentral({ catalogo, version, refrescar }: PanelProps) {
  const { filtros, cambiar } = useFiltros();
  const [modal, setModal] = useState<'recibir' | 'distribuir' | null>(null);
  const consultar = useCallback(() => api.movimientosCentral(filtros), [filtros]);
  const resumen = useConsulta(api.almacenCentral, version);
  const kardex = useConsulta(consultar, version);
  const series = resumen.datos || [];
  const permisos = catalogo.central;
  const listo = () => { setModal(null); refrescar(); };

  const anular = async (m: MovimientoCentral) => {
    const motivo = await pedirMotivo('Anular recepción', 'Se retira del Almacén central todo lo recibido en este registro (correlativos, hojas y stickers). Los movimientos originales se conservan.', 'Anular recepción');
    if (!motivo) return;
    try {
      await api.anularRecepcionCentral(m.solicitud, motivo);
      refrescar();
    } catch (error) {
      await Swal.fire('No se pudo anular', mensajeError(error), 'error');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-slate-600">El material del Almacén central no se usa para emitir hasta que se distribuye a una sede.</p>
        <div className="flex flex-wrap gap-3">
          {permisos?.recibir && <button type="button" onClick={() => setModal('recibir')} className={botonPrimario}><Plus size={16} /> Registrar recepción</button>}
          {permisos?.distribuir && <button type="button" onClick={() => setModal('distribuir')} className={botonSecundario}><Send size={16} /> Distribuir</button>}
        </div>
      </div>
      <Tabla columnas={['Tipo', 'Recurso', 'Almacén central', ...catalogo.sedes.map((s) => s.nombre), 'Total', 'Números en el central']}
        cargando={resumen.cargando} error={resumen.error} vacio="No hay tipos de certificado con numeración." filas={series.length}>
        {series.flatMap((s) => CLAVES.map((recurso) => {
          const enSedes = catalogo.sedes.map((sede) => s.sedes.find((x) => x.plantaKey === sede.key)?.saldos[recurso] ?? 0);
          return (
            <tr key={`${s.serie}-${recurso}`} className={recurso === 'STICKER' ? 'border-b border-slate-200' : ''}>
              <td className="p-3 font-bold">{recurso === 'CORRELATIVO' ? nombreSerie(s.serie, s.nombre) : ''}</td>
              <td className="p-3">{RECURSOS[recurso]}</td>
              <td className="p-3 font-bold text-[#052A79]">{s.central[recurso]}</td>
              {enSedes.map((valor, i) => <td key={catalogo.sedes[i].key} className="p-3">{valor}</td>)}
              <td className="p-3 font-bold">{enSedes.reduce((a, b) => a + b, s.central[recurso])}</td>
              <td className="p-3 font-mono text-xs">{recurso === 'CORRELATIVO' ? s.tramos.map((x) => rango(x.desde, x.hasta)).join(', ') || '-' : ''}</td>
            </tr>
          );
        }))}
      </Tabla>
      <section className="space-y-3" aria-label="Kardex del Almacén central">
        <h3 className="font-semibold">Kardex del Almacén central</h3>
        <div className="fg-filtros flex flex-wrap items-end gap-3">
          <Etiqueta texto="Tipo de certificado">
            <select value={filtros.serie || ''} onChange={(e) => cambiar({ serie: e.target.value })} className={campo}>
              <option value="">Todos</option>{series.map((s) => <option key={s.serie} value={s.serie}>{nombreSerie(s.serie, s.nombre)}</option>)}
            </select>
          </Etiqueta>
          <Etiqueta texto="Recurso">
            <select value={filtros.recurso || ''} onChange={(e) => cambiar({ recurso: e.target.value })} className={campo}>
              <option value="">Todos</option>{CLAVES.map((r) => <option key={r} value={r}>{RECURSOS[r]}</option>)}
            </select>
          </Etiqueta>
          <Etiqueta texto="Movimiento">
            <select value={filtros.movimiento || ''} onChange={(e) => cambiar({ movimiento: e.target.value })} className={campo}>
              <option value="">Todos</option>{Object.entries(MOVIMIENTOS).map(([clave, nombre]) => <option key={clave} value={clave}>{nombre}</option>)}
            </select>
          </Etiqueta>
          <FiltroFechas filtros={filtros} cambiar={cambiar} />
        </div>
        <Tabla columnas={['Fecha y hora', 'Tipo', 'Recurso', 'Movimiento', 'Destino', 'Entrada', 'Salida', 'Saldo', 'Números', 'Referencia', 'Usuario', '']}
          cargando={kardex.cargando} error={kardex.error} vacio="No hay movimientos con estos filtros." filas={kardex.datos?.filas.length || 0}>
          {kardex.datos?.filas.map((m) => (
            <tr key={m.id} className="border-b border-slate-100">
              <td className="whitespace-nowrap p-3 text-xs">{fechaHora(m.registradoEn)}</td>
              <td className="p-3">{nombreSerie(m.serie, m.tipoNombre)}</td>
              <td className="p-3">{RECURSOS[m.recurso]}</td>
              <td className="p-3 font-semibold">{MOVIMIENTOS[m.tipo]}{m.anulado && <span className="block text-xs font-normal text-slate-500">Anulada</span>}</td>
              <td className="p-3 font-bold">{['RECEPCION', 'DEVOLUCION'].includes(m.tipo) ? 'Almacén central' : m.destino || '-'}</td>
              <td className="p-3 font-bold text-green-700">{m.entrada || '-'}</td>
              <td className="p-3 font-bold text-red-700">{m.salida || '-'}</td>
              <td className="p-3" title={`Saldo anterior: ${m.saldoAnterior}`}><b>{m.saldoPosterior}</b></td>
              <td className="whitespace-nowrap p-3 font-mono text-[#052A79]">{m.numeroDesde && m.numeroHasta ? rango(m.numeroDesde, m.numeroHasta) : '-'}</td>
              <td className="max-w-56 p-3 text-xs">{[`Mov. ${m.id}`, m.documento, m.observacion].filter(Boolean).join('. ')}</td>
              <td className="p-3 text-xs">{m.usuario}</td>
              <td className="p-3">
                {permisos?.recibir && m.tipo === 'RECEPCION' && !m.anulado && (
                  <button type="button" title="Anular recepción" onClick={() => { void anular(m); }} className={botonIcono}><Undo2 size={16} /></button>
                )}
              </td>
            </tr>
          ))}
        </Tabla>
        {kardex.datos && <Paginador pagina={kardex.datos.pagina} limite={kardex.datos.limite} total={kardex.datos.total} onChange={(pagina) => cambiar({ pagina })} />}
      </section>
      {modal && <ModalMovimientoCentral accion={modal} series={series} sedes={catalogo.sedes} onCerrar={() => setModal(null)} onListo={listo} />}
    </div>
  );
}
