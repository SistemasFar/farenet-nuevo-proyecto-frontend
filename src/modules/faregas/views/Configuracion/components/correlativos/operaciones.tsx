
import type { Movimiento, MovimientoCentral } from '../../../../services/faregas-correlativos-sede.api';
import { Modal, Tabla } from './comun';
import { CLAVES, deRecurso, fechaHora, numerosDe, RECURSOS } from './utilidades';
import { IconButton } from '../../../../components/ui/IconButton';
import { UserDisplayName } from '../../../../components/ui/UserDisplayName';

type Asiento = Movimiento | MovimientoCentral;

/** Lo que entró o salió de un recurso y el saldo que dejó. */
export function CeldaRecurso({ movimiento }: { movimiento?: Asiento }) {
  if (!movimiento) return <td className="p-3 text-slate-400">-</td>;
  const { entrada, salida, saldoAnterior, saldoPosterior } = movimiento;
  return (
    <td className="whitespace-nowrap p-3" title={`Saldo anterior: ${saldoAnterior}`}>
      <b className={entrada ? 'text-green-700' : 'text-red-700'}>{entrada ? `+${entrada}` : `-${salida}`}</b>
      <span className="block text-xs text-slate-500">Saldo {saldoPosterior}</span>
    </td>
  );
}

/** Los movimientos internos de una operación, uno por recurso, tal como quedaron en el Kardex. */
export function ModalOperacion<T extends Asiento>({ titulo, movimientos, onCerrar, anular }: {
  titulo: string; movimientos: T[]; onCerrar: () => void;
  /** Texto y acción para anular un recurso por separado, si se puede. */
  anular?: (m: T) => { titulo: string; accion: () => void } | null;
}) {
  const [primero] = movimientos;
  return (
    <Modal titulo={titulo} guardando={false} soloLectura textoGuardar="" onCerrar={onCerrar} onGuardar={onCerrar}>
      <p className="text-sm text-slate-600">{fechaHora(primero.registradoEn)}. Registrado por <UserDisplayName usuario={primero.usuario} />.</p>
      <Tabla columnas={['Recurso', 'Entrada', 'Salida', 'Saldo anterior', 'Saldo', 'Movimiento', ...(anular ? ['Acciones'] : [])]}
        cargando={false} error="" vacio="" filas={movimientos.length}>
        {CLAVES.map((recurso) => deRecurso(movimientos, recurso)).filter((m) => m !== undefined).map((m) => {
          const accion = anular?.(m);
          return (
            <tr key={m.id} className="border-b border-slate-100">
              <td className="p-3 font-bold">{RECURSOS[m.recurso]}{m.recurso === 'CORRELATIVO' && <span className="block font-mono text-xs font-normal">{numerosDe([m])}</span>}</td>
              <td className="p-3 font-bold text-green-700">{m.entrada || '-'}</td>
              <td className="p-3 font-bold text-red-700">{m.salida || '-'}</td>
              <td className="p-3">{m.saldoAnterior}</td>
              <td className="p-3 font-bold">{m.saldoPosterior}</td>
              <td className="p-3 text-xs">N° {m.id}</td>
              {anular && <td className="p-3">{accion && (
                <IconButton accion="anular" title={accion.titulo} aria-label={`${accion.titulo}: ${RECURSOS[m.recurso].toLowerCase()}`} onClick={accion.accion} />
              )}</td>}
            </tr>
          );
        })}
      </Tabla>
    </Modal>
  );
}
