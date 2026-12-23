import Swal from 'sweetalert2';
import { useCallback, useState } from 'react';
import { Plus, FileSpreadsheet } from 'lucide-react';
import { exportarExcel } from '../../../../utils/exportar-excel';
import { nombreArchivo } from '../../../../utils/nombre-archivo';
import { faregasCorrelativosSedeApi as api, LIMITE_EXPORTACION, MIXTO, type EstadoRecepcion, type Recepcion } from '../../../../services/faregas-correlativos-sede.api';
import { Etiqueta, FiltroFechas, FiltroTipo, Paginador, Tabla } from './comun';
import { ModalEliminar } from './ModalEliminar';
import { ModalEdicion } from './ModalesRecepcion';
import { ModalMovimientoCentral } from './ModalMovimientoCentral';
import { botonPrimario, campo, CLAVES, fechaCorta, fechaHora, filtrosArchivo, mensajeError, nombreSerie, rango, RECURSOS, useConsulta, useFiltros, type PanelProps } from './utilidades';
import { IconButton } from '../../../../components/ui/IconButton';
import { nombreUsuario } from '../../../../utils/nombres-usuario';
import { Button } from '../../../../components/ui/Button';
import { FilterBar } from '../../../../components/ui/FilterBar';

const ESTADOS: Record<EstadoRecepcion, { texto: string; clases: string }> = {
  VIGENTE: { texto: 'Vigente', clases: 'border-green-200 bg-green-100 text-green-700' },
  ACTIVO: { texto: 'Vigente', clases: 'border-green-200 bg-green-100 text-green-700' },
  AGOTADO: { texto: 'Agotado', clases: 'border-red-200 bg-red-100 text-red-700' },
  CERRADO: { texto: 'Cerrado', clases: 'border-slate-300 bg-slate-200 text-slate-600' },
  ANULADO: { texto: 'Anulado', clases: 'border-slate-300 bg-slate-100 text-slate-500' },
};

const COLUMNAS_EXCEL = [
  { key: 'sede', header: 'Sede', width: 22 }, { key: 'tipo', header: 'Tipo de certificado', width: 30 }, { key: 'dg', header: 'Código DG', width: 12 },
  { key: 'fecha', header: 'Fecha de recepción', width: 18 },
  { key: 'desde', header: 'Número inicial', width: 14 }, { key: 'hasta', header: 'Número final', width: 14 }, { key: 'cantidad', header: 'Cantidad', width: 10 },
  { key: 'restantes', header: 'Sin entregar', width: 12 }, { key: 'inutilizados', header: 'Inutilizados', width: 12 },
  { key: 'hojas', header: 'Hojas', width: 10 }, { key: 'stickers', header: 'Stickers', width: 10 }, { key: 'estado', header: 'Estado', width: 12 },
  { key: 'archivado', header: 'Archivado', width: 22 }, { key: 'motivo', header: 'Motivo de anulación o archivo', width: 40 },
  { key: 'observacion', header: 'Observaciones', width: 34 },
  { key: 'usuario', header: 'Registrado por', width: 28 }, { key: 'registro', header: 'Fecha y hora de registro', width: 22 },
];

const motivoRetiro = (r: Recepcion) => [
  r.anuladoMotivo && `Anulado por ${nombreUsuario(r.anuladoPor)}: ${r.anuladoMotivo}`, r.archivadoMotivo && `Archivado por ${nombreUsuario(r.archivadoPor)}: ${r.archivadoMotivo}`,
].filter(Boolean).join('. ');

/** Lo que las sedes pueden recibir hoy. */
function DisponibleEnCentral({ version }: { version: number }) {
  const { datos, error, cargando } = useConsulta(api.centralDisponible, version);
  const series = (datos || []).filter((s) => s.recibe);
  return (
    <section className="space-y-2" aria-label="Disponible en el Almacén central">
      <h3 className="font-semibold">Disponible en el Almacén central</h3>
      <Tabla columnas={['Tipo de certificado', ...CLAVES.map((r) => RECURSOS[r]), 'Rangos disponibles']}
        cargando={cargando} error={error} vacio="No hay tipos de certificado con numeración." filas={series.length}>
        {series.map((s) => (
          <tr key={s.serie} className="border-b border-slate-100">
            <td className="p-3 font-bold">{nombreSerie(s.serie, s.nombre)}</td>
            {CLAVES.map((r) => <td key={r} className={`p-3 ${s.central[r] ? 'font-bold' : 'text-slate-400'}`}>{s.central[r]}</td>)}
            <td className="p-3 font-mono text-xs">{s.tramos.map((t) => rango(t.desde, t.hasta)).join(', ') || '-'}</td>
          </tr>
        ))}
      </Tabla>
    </section>
  );
}

export function PanelRecepciones({ catalogo, plantaKey, version, refrescar }: PanelProps) {
  const { filtros, cambiar } = useFiltros();
  const [modal, setModal] = useState<{ tipo: 'nueva' } | { tipo: 'editar' | 'eliminar'; rango: Recepcion } | null>(null);
  const consultar = useCallback(() => api.recepciones({ ...filtros, plantaKey }), [filtros, plantaKey]);
  const { datos, error, cargando } = useConsulta(consultar, version);
  const cerrarModal = () => setModal(null);
  const listo = () => { setModal(null); refrescar(); };

  const exportar = async () => {
    try {
      const { filas, total } = await api.recepciones({ ...filtros, plantaKey, pagina: 1, limite: LIMITE_EXPORTACION });
      exportarExcel(nombreArchivo('Recepciones_Correlativos', ...filtrosArchivo(filtros, plantaKey, catalogo)), 'Recepciones', COLUMNAS_EXCEL, filas.map((r) => ({
        sede: r.sede, tipo: r.serie === MIXTO ? 'Mixto histórico' : r.tipoNombre, dg: r.serie === MIXTO ? '' : r.serie,
        fecha: fechaCorta(r.fechaRecepcion), responsable: r.responsable, desde: r.rangoInicio, hasta: r.rangoFin, cantidad: r.cantidad,
        restantes: r.restantes, inutilizados: r.inutilizados, hojas: r.hojas, stickers: r.stickers, estado: ESTADOS[r.estado].texto,
        archivado: r.archivadoEn ? fechaHora(r.archivadoEn) : '', motivo: motivoRetiro(r),
        documento: r.documento, observacion: r.observacion, usuario: nombreUsuario(r.usuarioRegistro), registro: fechaHora(r.registradoEn),
      })));
      if (total > filas.length) await Swal.fire('Exportación parcial', `Se exportaron ${filas.length} de ${total} registros. Reduce el período para descargar el resto.`, 'warning');
    } catch (fallo) {
      await Swal.fire('No se pudo exportar', mensajeError(fallo), 'error');
    }
  };

  return (
    <div className="space-y-4">
      <DisponibleEnCentral version={version} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="font-semibold">Recepciones de la sede</h3>
        <div className="flex flex-wrap gap-3">
          <Button variante="excel" icono={FileSpreadsheet} onClick={() => { void exportar(); }}>Exportar Excel</Button>
          <button type="button" onClick={() => setModal({ tipo: 'nueva' })} className={botonPrimario}><Plus size={16} /> Recibir del Almacén central</button>
        </div>
      </div>
      <FilterBar>
        <FiltroTipo catalogo={catalogo} valor={filtros.serie} onChange={(serie) => cambiar({ serie })} />
        <Etiqueta texto="Estado">
          <select value={filtros.estado || ''} onChange={(e) => cambiar({ estado: e.target.value })} className={campo}>
            <option value="">Habitual (sin anulados ni archivados)</option>
            <option value="TODOS">Todos</option>
            <option value="VIGENTE">Vigente</option>
            <option value="AGOTADO">Agotado</option>
            <option value="CERRADO">Cerrado</option>
            <option value="ANULADO">Anulado</option>
            <option value="ARCHIVADO">Archivado</option>
          </select>
        </Etiqueta>
        <FiltroFechas filtros={filtros} cambiar={cambiar} />
      </FilterBar>
      <Tabla columnas={['Sede', 'Tipo', 'Recepción', 'Rango', 'Cantidad', 'Sin entregar', 'Hojas', 'Stickers', 'Estado', 'Acciones']}
        cargando={cargando} error={error} vacio="No hay recepciones con estos filtros." filas={datos?.filas.length || 0}>
        {datos?.filas.map((r) => (
          <tr key={r.id} className="border-b border-slate-100">
            <td className="p-3 font-bold">{r.sede}</td>
            <td className="p-3">{nombreSerie(r.serie, r.tipoNombre)}</td>
            <td className="p-3 text-xs">{fechaCorta(r.fechaRecepcion)}</td>
            <td className="whitespace-nowrap p-3 font-mono font-bold text-fg-azul">{r.rangoInicio} - {r.rangoFin}</td>
            <td className="p-3">{r.cantidad}</td>
            <td className="p-3 font-bold">
              {r.restantes}
              {r.inutilizados > 0 && <span className="block text-xs font-normal text-slate-500">{r.inutilizados} inutilizado(s)</span>}
            </td>
            <td className="p-3">{r.hojas ?? '-'}</td>
            <td className="p-3">{r.stickers ?? '-'}</td>
            <td className="p-3" title={motivoRetiro(r) || undefined}>
              <span className={`rounded border px-2 py-1 text-xs font-bold ${ESTADOS[r.estado].clases}`}>{ESTADOS[r.estado].texto}</span>
              {r.archivadoEn && <span className="mt-1 block whitespace-nowrap text-xs text-slate-500">Archivado {fechaCorta(r.archivadoEn)}</span>}
            </td>
            <td className="p-3">
              <div className="flex gap-2">
                {!['CERRADO', 'ANULADO'].includes(r.estado) && (
                  <IconButton accion="editar" title="Editar" onClick={() => setModal({ tipo: 'editar', rango: r })} />
                )}
                {r.estado !== 'ANULADO' && !r.archivadoEn && catalogo.permisos.cerrar && (
                  <IconButton accion="anular" title="Anular recepción" onClick={() => setModal({ tipo: 'eliminar', rango: r })} />
                )}
              </div>
            </td>
          </tr>
        ))}
      </Tabla>
      {datos && <Paginador pagina={datos.pagina} limite={datos.limite} total={datos.total} onChange={(pagina) => cambiar({ pagina })} />}
      {modal?.tipo === 'nueva' && <ModalMovimientoCentral accion="recibir-en-sede" catalogo={catalogo} plantaKey={plantaKey} onCerrar={cerrarModal} onListo={listo} />}
      {modal?.tipo === 'editar' && <ModalEdicion rango={modal.rango} onCerrar={cerrarModal} onListo={listo} />}
      {modal?.tipo === 'eliminar' && <ModalEliminar rango={modal.rango} onCerrar={cerrarModal} onListo={listo} />}
    </div>
  );
}
