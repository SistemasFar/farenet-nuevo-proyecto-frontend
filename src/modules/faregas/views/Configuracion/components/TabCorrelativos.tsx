import { useRef, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { faregasCorrelativosSedeApi } from '../../../services/faregas-correlativos-sede.api';
import type { MainLayoutContext } from '../../Dashboard/MainLayout';
import { Etiqueta } from './correlativos/comun';
import { PanelAlmacenCentral } from './correlativos/PanelAlmacenCentral';
import { PanelDisponibilidad } from './correlativos/PanelDisponibilidad';
import { PanelKardex } from './correlativos/PanelKardex';
import { PanelRecepciones } from './correlativos/PanelRecepciones';
import { PanelRectificar } from './correlativos/PanelRectificar';
import { campo, useConsulta } from './correlativos/utilidades';

/**
 * CONFIGURACIÓN → CORRELATIVOS: recepción y control de los correlativos DG por sede y tipo de certificado.
 * Submódulos, cada uno con una responsabilidad:
 *  - Kardex por sede: disponibilidad con semáforo, movimientos por operación, exportación y ajustes autorizados.
 *  - Almacén / Recepción por sede: única pantalla que distribuye. Recibir descuenta el central y aumenta la sede a la vez.
 *  - Almacén central (con su permiso): ingresos del proveedor, stock, rangos, lo distribuido a cada sede y sus movimientos.
 *  - Rectificar correlativos (con su permiso): corrige un rango mal registrado y resuelve sus certificados y comprobantes.
 * En los dos primeros siempre se consulta una sola sede: la activa del usuario o la que elija entre las suyas. El material por conciliar y el historial siguen registrándose en la base
 * y en la auditoría, pero no se muestran. Los tipos y sus códigos salen del catálogo.
 */

const SECCIONES = [
  { id: 'KARDEX', texto: 'Kardex por sede', Panel: PanelDisponibilidad },
  { id: 'RECEPCIONES', texto: 'Almacén / Recepción por sede', Panel: PanelRecepciones },
  { id: 'CENTRAL', texto: 'Almacén central', Panel: PanelAlmacenCentral },
  { id: 'RECTIFICAR', texto: 'Rectificar correlativos', Panel: PanelRectificar },
] as const;

/** `sede` y `serie` llegan desde la campanita para ubicar el registro del aviso. */
export default function TabCorrelativos({ sede = null, serie = null }: { sede?: string | null; serie?: string | null }) {
  const sedeActiva = useOutletContext<MainLayoutContext | undefined>()?.plantaKey || '';
  const [seccion, setSeccion] = useState<(typeof SECCIONES)[number]['id']>('KARDEX');
  const [elegida, setElegida] = useState(sede ?? '');
  const [seleccion, setSeleccion] = useState<{ sede: string; codigo: string } | null>(null);
  const [version, setVersion] = useState(0);
  const refKardex = useRef<HTMLElement>(null);
  const { datos: catalogo, error } = useConsulta(faregasCorrelativosSedeApi.catalogo, version);

  if (!catalogo) {
    return error
      ? <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">{error}</p>
      : <p className="p-8 text-center text-slate-500">Cargando...</p>;
  }
  if (!catalogo.instalado) {
    return (
      <p role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
        El control de correlativos por tipo aún no está instalado en la base de datos. La emisión de certificados sigue funcionando con los rangos actuales.
      </p>
    );
  }
  if (!catalogo.sedes.length) return <p className="p-8 text-center text-slate-500">No tienes sedes asignadas.</p>;
  const propia = (key: string) => catalogo.sedes.some((s) => s.key === key);
  // Una sede que no es del usuario nunca se consulta, aunque venga en el enlace del aviso.
  const ajena = elegida !== '' && !propia(elegida);
  const plantaKey = propia(elegida) ? elegida : propia(sedeActiva) ? sedeActiva : catalogo.sedes[0].key;
  const dgPermitidos = ['22', '39', '41'];
  const codigoInicial = !ajena && !seleccion && propia(sede ?? '') && sede === plantaKey ? serie : null;
  const codigo = seleccion?.sede === plantaKey ? seleccion.codigo : codigoInicial || '';
  const codigoKardex = dgPermitidos.includes(codigo) ? codigo : '';
  const cambiarSede = (key: string) => {
    setElegida(key);
    setSeleccion({ sede: key, codigo: '' });
  };
  const seleccionar = (dg: string, desplazar = false) => {
    setSeleccion({ sede: plantaKey, codigo: dg });
    if (desplazar) refKardex.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
  };
  const panelProps = { catalogo, plantaKey, destacar: codigoKardex || null, version, refrescar: () => setVersion((v) => v + 1) };
  const secciones = SECCIONES.filter((s) => (s.id === 'CENTRAL' ? catalogo.central?.ver
    : s.id !== 'RECTIFICAR' || (catalogo.rectificacion?.instalado && catalogo.rectificacion.permitido)));
  const { Panel } = secciones.find((s) => s.id === seccion) ?? secciones[0];
  return (
    <div className="animate-in fade-in slide-in-from-bottom-4 space-y-4 duration-500">
      <div className="fg-filtros flex flex-wrap items-end justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div role="tablist" aria-label="Secciones de correlativos" className="fg-pestanas fg-pestanas--ajustadas">
          {secciones.map((s) => (
            <button key={s.id} type="button" role="tab" aria-selected={s.id === seccion} onClick={() => setSeccion(s.id)}
              className="fg-pestana" data-activa={s.id === seccion}>
              {s.texto}
            </button>
          ))}
        </div>
        {!['CENTRAL', 'RECTIFICAR'].includes(seccion) && (
          <div className="min-w-64">
            <Etiqueta texto="Sede">
              <select value={plantaKey} onChange={(e) => cambiarSede(e.target.value)} className={campo}>
                {catalogo.sedes.map((s) => <option key={s.key} value={s.key}>{s.nombre}</option>)}
              </select>
            </Etiqueta>
          </div>
        )}
      </div>
      {ajena && (
        <p role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900">
          El aviso corresponde a una sede que no tienes asignada. Se muestran solo tus sedes.
        </p>
      )}
      <Panel key={plantaKey} {...panelProps} seleccionar={seleccionar} />
      {seccion === 'KARDEX' && (
        <section ref={refKardex} className="space-y-3" aria-label="Kardex">
          <h3 className="font-semibold">Movimientos de la sede</h3>
          <PanelKardex key={`${plantaKey}-${codigoKardex}`} {...panelProps} serieInicial={codigoKardex || null} />
        </section>
      )}
    </div>
  );
}
