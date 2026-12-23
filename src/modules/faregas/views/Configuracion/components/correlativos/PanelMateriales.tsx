import { useCallback, useState } from 'react';

import Swal from 'sweetalert2';
import { faregasCorrelativosSedeApi as api, type MaterialPendiente } from '../../../../services/faregas-correlativos-sede.api';
import { Etiqueta, FiltroTipo, Modal, Paginador, Tabla } from './comun';
import { campo, fechaHora, mensajeError, nombreSerie, useConsulta, useFiltros, type PanelProps } from './utilidades';
import { IconButton } from '../../../../components/ui/IconButton';
import { UserDisplayName } from '../../../../components/ui/UserDisplayName';
import { FilterBar } from '../../../../components/ui/FilterBar';

const RECURSOS = { HOJA: 'Hojas', STICKER: 'Stickers' };
const ORIGENES = { RECTIFICACION: 'Rectificación', DUPLICADO: 'Duplicado' };
const CAUSAS = { SEDE_SIN_CONTROL: 'La sede no tenía control de material', SALDO_INSUFICIENTE: 'No había saldo suficiente' };

function ModalConciliar({ pendiente, onCerrar, onListo }: { pendiente: MaterialPendiente; onCerrar: () => void; onListo: () => void }) {
  const [cantidad, setCantidad] = useState(pendiente.cantidadPrevista === null ? '' : String(pendiente.cantidadPrevista));
  const [descontar, setDescontar] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [guardando, setGuardando] = useState(false);

  const guardar = async () => {
    if (!/^\d{1,2}$/.test(cantidad) || !motivo.trim()) {
      await Swal.fire('Faltan datos', 'Indica la cantidad realmente usada y el motivo.', 'warning');
      return;
    }
    setGuardando(true);
    try {
      await api.conciliarMaterial(pendiente.id, { cantidad: Number(cantidad), descontar, motivo });
      onListo();
    } catch (error) {
      setGuardando(false);
      await Swal.fire('No se pudo conciliar', mensajeError(error), 'error');
    }
  };

  return (
    <Modal titulo="Conciliar material" guardando={guardando} textoGuardar="Conciliar" onCerrar={onCerrar} onGuardar={() => { void guardar(); }}>
      <p className="text-sm text-slate-600">
        {RECURSOS[pendiente.recurso]} del certificado <b>{pendiente.numeroNuevo}</b>, que reemplazó al {pendiente.numeroAnterior} en {pendiente.sede}.
      </p>
      <Etiqueta texto="Cantidad realmente usada"><input type="number" min={0} max={50} value={cantidad} onChange={(e) => setCantidad(e.target.value)} className={campo} /></Etiqueta>
      <label className="flex items-start gap-2 text-sm text-slate-700">
        <input type="checkbox" className="mt-1" checked={descontar} onChange={(e) => setDescontar(e.target.checked)} />
        <span>Descontar del saldo actual de {nombreSerie(pendiente.serie)}. Márcalo solo si ese material salió de una recepción registrada. Si no, queda la constancia y el saldo no cambia.</span>
      </label>
      <Etiqueta texto="Motivo"><textarea rows={2} maxLength={500} value={motivo} onChange={(e) => setMotivo(e.target.value)} className={campo} /></Etiqueta>
    </Modal>
  );
}

export function PanelMateriales({ catalogo, plantaKey, version, refrescar }: PanelProps) {
  const { filtros, cambiar } = useFiltros();
  const [elegido, setElegido] = useState<MaterialPendiente | null>(null);
  const estado = filtros.estado ?? 'PENDIENTE';
  const consultar = useCallback(() => api.materiales({ ...filtros, estado, plantaKey }), [filtros, estado, plantaKey]);
  const { datos, error, cargando } = useConsulta(consultar, version);

  return (
    <div className="space-y-4">
      <p className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-600">
        Aquí queda cada rectificación o duplicado cuyo material no se pudo descontar. No cambia ningún saldo hasta que alguien lo concilie.
      </p>
      <FilterBar>
        <FiltroTipo catalogo={catalogo} valor={filtros.serie} onChange={(serie) => cambiar({ serie })} />
        <Etiqueta texto="Situación">
          <select value={estado} onChange={(e) => cambiar({ estado: e.target.value })} className={campo}>
            <option value="PENDIENTE">Pendientes</option>
            <option value="CONCILIADO">Conciliados</option>
            <option value="">Todos</option>
          </select>
        </Etiqueta>
      </FilterBar>
      <Tabla columnas={['Fecha y hora', 'Sede', 'Tipo', 'Material', 'Previsto', 'Origen', 'Certificado anterior', 'Certificado nuevo', 'Situación', 'Usuario', '']}
        cargando={cargando} error={error} vacio="No hay material con estos filtros." filas={datos?.filas.length || 0}>
        {datos?.filas.map((m) => (
          <tr key={m.id} className="border-b border-slate-100">
            <td className="whitespace-nowrap p-3 text-xs">{fechaHora(m.registradoEn)}</td>
            <td className="p-3 font-bold">{m.sede}</td>
            <td className="p-3">{nombreSerie(m.serie)}<span className="block whitespace-nowrap text-xs text-slate-500">Rango {m.rangoInicio} - {m.rangoFin}</span></td>
            <td className="p-3">{RECURSOS[m.recurso]}</td>
            <td className="p-3">{m.cantidadPrevista ?? 'Sin configurar'}</td>
            <td className="p-3">{ORIGENES[m.origen]}</td>
            <td className="whitespace-nowrap p-3 font-mono text-red-700">{m.numeroAnterior}</td>
            <td className="whitespace-nowrap p-3 font-mono font-bold text-fg-azul">{m.numeroNuevo}</td>
            <td className="max-w-64 p-3 text-xs">
              {m.conciliadoEn
                ? <><b className="text-green-700">Conciliado: {m.cantidadReal}</b> {m.descontado ? '(descontado del saldo)' : '(sin mover el saldo)'}<span className="block text-slate-500">{fechaHora(m.conciliadoEn)}, {m.conciliadoPor}. {m.conciliadoMotivo}</span></>
                : <><b className="text-amber-700">Pendiente</b><span className="block text-slate-500">{CAUSAS[m.causa]}</span></>}
            </td>
            <td className="p-3 text-xs"><UserDisplayName usuario={m.usuario} /></td>
            <td className="p-3">
              {catalogo.permisos.ajustar && !m.conciliadoEn && (
                <IconButton accion="conciliar" title="Conciliar material" onClick={() => setElegido(m)} />
              )}
            </td>
          </tr>
        ))}
      </Tabla>
      {datos && <Paginador pagina={datos.pagina} limite={datos.limite} total={datos.total} onChange={(pagina) => cambiar({ pagina })} />}
      {elegido && <ModalConciliar pendiente={elegido} onCerrar={() => setElegido(null)} onListo={() => { setElegido(null); refrescar(); }} />}
    </div>
  );
}
