import { useCallback, useState } from 'react';
import { faregasCorrelativosSedeApi as api } from '../../../../services/faregas-correlativos-sede.api';
import { MIXTO } from '../../../../services/faregas-correlativos-sede.api';
import { Etiqueta, Tabla } from './comun';
import { campo, CLASES_NIVEL, nivelHojas, useConsulta, type PanelProps } from './utilidades';

/**
 * Disponibilidad de una sede: una fila por código DG, coloreada según el semáforo de hojas. Al hacer clic en una fila,
 * el Kardex de abajo se filtra por esa sede y ese código. El consumo de hojas y stickers por tipo no se edita aquí.
 */
export function PanelDisponibilidad({ plantaKey, destacar, version, seleccionar }: PanelProps) {
  const consultar = useCallback(() => api.disponibilidad({ plantaKey }), [plantaKey]);
  const { datos, error, cargando } = useConsulta(consultar, version);

  const [serieFiltro, setSerieFiltro] = useState(destacar ?? '');
  const [estado, setEstado] = useState('');
  const categorias = [['22', 'Hojas GNV'], ['39', 'Hojas Conformidad'], ['41', 'Hojas GLP']];
  // Solo la sede elegida, aunque la respuesta trajera otras.
  const filas = (datos || []).filter(sede => sede.plantaKey === plantaKey).flatMap(sede => categorias.map(([codigo, producto]) => {
    const dato = sede.series.find(item => item.serie === codigo);
    const hojas = dato?.hojas.disponibles ?? 0;
    const nivel = nivelHojas(hojas);
    return { sede, codigo, producto, dato, hojas, nivel } as const;
  })).filter(fila => (!serieFiltro || fila.codigo === serieFiltro) && (!estado || fila.nivel === estado));

  // Una sede que aún no recibe por tipo sigue emitiendo de su rango histórico: se informa para no leer "Agotado" como falta de números.
  const historicas = (datos || []).filter(sede => sede.modo !== 'POR_TIPO' && sede.plantaKey === plantaKey)
    .map(sede => ({ sede: sede.sede, quedan: sede.series.find(item => item.serie === MIXTO)?.disponibles ?? 0 }))
    .filter(sede => sede.quedan > 0);

  if (error) return <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</p>;
  if (!datos?.length) return <p className="p-8 text-center text-slate-500">{cargando ? 'Cargando...' : 'No tienes sedes asignadas.'}</p>;
  return (
    <div className="space-y-6">
      <div className="fg-filtros flex flex-wrap gap-3">
        <Etiqueta texto="Código DG">
          <select value={serieFiltro} onChange={e => { setSerieFiltro(e.target.value); seleccionar?.(e.target.value); }} className={campo}>
            <option value="">Todos</option>
            {categorias.map(([codigo, producto]) => <option key={codigo} value={codigo}>DG-{codigo} {producto}</option>)}
          </select>
        </Etiqueta>
        <Etiqueta texto="Disponibilidad de hojas">
          <select value={estado} onChange={e => setEstado(e.target.value)} className={campo}>
            <option value="">Todas</option><option value="VERDE">Disponible (40 o más)</option>
            <option value="AMBAR">Stock bajo (20 a 39)</option><option value="ROJO">Crítico (0 a 19)</option>
          </select>
        </Etiqueta>
      </div>
      <Tabla columnas={['Sede', 'Código', 'Producto', 'Entradas', 'Salidas', 'Correlativos', 'Hojas', 'Stickers', 'Estado']}
        cargando={cargando} error={error} filas={filas.length} vacio="No hay inventario con esos filtros.">
        {filas.map(({ sede, codigo, producto, dato, hojas, nivel }) => {
          const estilo = CLASES_NIVEL[nivel];
          const elegida = codigo === destacar;
          return <tr key={sede.plantaKey + '-' + codigo} aria-selected={elegida} aria-label={'DG-' + codigo + ' ' + (dato?.nombre || producto)}
            tabIndex={0} title="Ver el Kardex de este código"
            onClick={() => seleccionar?.(codigo, true)}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); seleccionar?.(codigo, true); } }}
            className={`cursor-pointer border-b border-white ${estilo.fila} ${elegida ? 'font-semibold outline outline-2 -outline-offset-2 outline-[#052A79]' : ''}`}>
            <td>{sede.sede}</td><td>DG-{codigo}</td><td>{producto}</td>
            <td>{dato?.recibidos ?? 0}</td><td>{dato?.consumidos ?? 0}</td><td>{dato?.disponibles ?? 0}</td>
            <td>{hojas}</td><td>{dato?.stickers.disponibles ?? 0}</td>
            <td><span className={`inline-flex items-center gap-1.5 font-semibold ${estilo.texto}`}><span className={`h-2 w-2 rounded-full ${estilo.punto}`} />{estilo.etiqueta}</span></td>
          </tr>;
        })}
      </Tabla>
      {historicas.length > 0 && (
        <p role="note" className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          {historicas.map(h => `${h.sede}: quedan ${h.quedan} números del rango histórico`).join(' · ')}. Estas sedes siguen emitiendo
          de ese rango hasta su primera recepción por tipo, que las cambia solas a DG-22, DG-39 y DG-41.
        </p>
      )}
    </div>
  );
}
