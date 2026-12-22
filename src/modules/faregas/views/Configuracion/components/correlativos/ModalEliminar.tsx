import { useCallback, useState } from 'react';
import Swal from 'sweetalert2';
import { faregasCorrelativosSedeApi as api, type EvaluacionEliminacion, type Recepcion } from '../../../../services/faregas-correlativos-sede.api';
import { Etiqueta, Modal } from './comun';
import { campo, mensajeError, nombreSerie, useConsulta } from './utilidades';

type Accion = 'ANULAR' | 'CERRAR' | 'ARCHIVAR';

const TEXTOS: Record<Accion, { titulo: string; boton: string; motivo: string; falta: string }> = {
  ANULAR: { titulo: 'Eliminar recepción', boton: 'Eliminar', motivo: 'Motivo de eliminación', falta: 'Indica por qué se elimina la recepción.' },
  CERRAR: { titulo: 'Cerrar saldo restante', boton: 'Cerrar saldo', motivo: 'Motivo del cierre', falta: 'Indica por qué se cierra el saldo restante.' },
  ARCHIVAR: { titulo: 'Archivar rango', boton: 'Archivar', motivo: 'Motivo del archivo', falta: 'Indica por qué se archiva el rango.' },
};

/** Registros que dependen del rango, para que se entienda por qué no se puede anular. */
const resumenEvidencia = (evidencia: EvaluacionEliminacion['evidencia']) => {
  if (!evidencia) return '';
  const partes: [number, string][] = [
    [evidencia.certificados, 'certificado(s) emitido(s) en la sede'], [evidencia.certificadosOtrasSedes, 'certificado(s) de otras sedes con estos números'],
    [evidencia.consumos, 'consumo(s) en el kardex'], [evidencia.inutilizados, 'número(s) inutilizado(s)'],
    [evidencia.reemplazos, 'reemplazo(s)'], [evidencia.regularizaciones, 'rango(s) creados a partir de este'],
  ];
  return partes.filter(([n]) => n > 0).map(([n, texto]) => `${n} ${texto}`).join(', ');
};

/**
 * Eliminar no borra la fila: la anula si no hay uso comprobable, cierra el saldo restante si ya tuvo uso, o la archiva
 * si terminó y hay registros que dependen de ella. Qué corresponde lo decide el servidor, que lo repite al confirmar.
 */
export function ModalEliminar({ rango, onCerrar, onListo }: { rango: Recepcion; onCerrar: () => void; onListo: () => void }) {
  const consultar = useCallback(() => api.evaluarEliminacion(rango.id), [rango.id]);
  const { datos, error } = useConsulta(consultar, 0);
  const [motivo, setMotivo] = useState('');
  const [entendido, setEntendido] = useState(false);
  const [sinUso, setSinUso] = useState(false);
  const [eleccion, setEleccion] = useState<Accion | null>(null);
  const [guardando, setGuardando] = useState(false);
  const accion: Accion = eleccion || datos?.accion || 'ANULAR';
  const textos = TEXTOS[accion];
  const cierre = accion === 'CERRAR';
  const declarar = accion === 'ANULAR' && Boolean(datos?.requiereDeclaracion);
  const puede = Boolean(datos?.permitido);

  const confirmar = async () => {
    if (!datos || !puede) return;
    if (!motivo.trim()) {
      await Swal.fire('Falta el motivo', textos.falta, 'warning');
      return;
    }
    if (datos.dejaSinNumeros && !entendido) {
      await Swal.fire('Falta confirmar', 'Marca la casilla para confirmar que la sede puede quedarse sin este rango.', 'warning');
      return;
    }
    if (declarar && !sinUso) {
      await Swal.fire('Falta confirmar', 'Marca la casilla para declarar que estos números nunca se usaron. Si no estás seguro, elige archivar.', 'warning');
      return;
    }
    setGuardando(true);
    try {
      if (cierre) await api.cerrar(rango.id, motivo.trim());
      else if (accion === 'ARCHIVAR') await api.archivar(rango.id, motivo.trim());
      else await api.anular(rango.id, motivo.trim(), { confirmaSinNumeros: entendido, ...(declarar && { confirmaSinUso: sinUso }) });
      onListo();
      if (cierre) await Swal.fire('Saldo cerrado', `Los ${datos.restantes} correlativos restantes ya no se usarán. Los certificados emitidos no cambian.`, 'success');
      else if (accion === 'ARCHIVAR') await Swal.fire('Rango archivado', 'Ya no aparece en el listado habitual. Para consultarlo, elige Archivado en el filtro Estado.', 'success');
      else await Swal.fire('Recepción eliminada', declarar
        ? 'Quedó anulada y ya no aparece en el listado habitual. Sus números no vuelven a estar disponibles.'
        : 'Quedó anulada y su saldo se descontó. Lo que vino del Almacén central volvió a él. El registro se conserva en el kardex y en el historial.', 'success');
    } catch (fallo) {
      setGuardando(false);
      await Swal.fire('No se realizó el cambio', mensajeError(fallo), 'error');
    }
  };

  const detalle: [string, string | number][] = [
    ['Sede', rango.sede], ['Tipo de certificado', nombreSerie(rango.serie, rango.tipoNombre)], ['Rango', `${rango.rangoInicio} - ${rango.rangoFin}`],
    ['Correlativos', rango.cantidad], ['Hojas', rango.hojas ?? 'Sin registrar'], ['Stickers', rango.stickers ?? 'Sin registrar'],
  ];
  if (datos?.entregados || datos?.inutilizados) {
    detalle.push([datos.requiereDeclaracion ? 'Usados según el contador' : 'Ya utilizados', datos.entregados + datos.inutilizados], ['Saldo restante', datos.restantes]);
  }

  return (
    <Modal titulo={textos.titulo} guardando={guardando} peligro={accion !== 'ARCHIVAR'} soloLectura={!puede}
      textoGuardar={textos.boton} onCerrar={onCerrar} onGuardar={() => { void confirmar(); }}>
      <dl className="grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm sm:grid-cols-3">
        {detalle.map(([texto, valor]) => (
          <div key={texto}><dt className="text-xs font-bold text-slate-500">{texto}</dt><dd className="font-bold text-slate-800">{valor}</dd></div>
        ))}
      </dl>
      {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {!error && !datos && <p className="text-sm text-slate-500">Comprobando si se puede eliminar...</p>}
      {datos && !puede && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <p className="font-bold">{cierre ? 'Esta recepción ya se usó y su saldo todavía no se puede cerrar.' : 'Esta recepción no se puede eliminar.'}</p>
          <p>{datos.mensaje}</p>
        </div>
      )}
      {datos && puede && (
        <>
          {datos.requiereDeclaracion && datos.archivable && (
            <fieldset className="space-y-2 text-sm text-slate-700">
              <legend className="mb-1 text-xs font-bold text-slate-500">Qué quieres hacer</legend>
              <label className="flex items-start gap-2">
                <input type="radio" name="accion" checked={accion === 'ANULAR'} onChange={() => setEleccion('ANULAR')} className="mt-1" />
                <span><b>Anular.</b> El rango se registró por error y sus números nunca se usaron.</span>
              </label>
              <label className="flex items-start gap-2">
                <input type="radio" name="accion" checked={accion === 'ARCHIVAR'} onChange={() => setEleccion('ARCHIVAR')} className="mt-1" />
                <span><b>Archivar.</b> No sé con certeza si se usaron, o prefiero conservarlo como está.</span>
              </label>
            </fieldset>
          )}
          <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
            {accion === 'ARCHIVAR'
              ? `${resumenEvidencia(datos.evidencia) ? `Este rango no se puede anular porque tiene registros vinculados: ${resumenEvidencia(datos.evidencia)}. ` : ''}Al archivarlo dejará de aparecer en el listado habitual. No cambian sus números, sus movimientos ni sus certificados, y puedes consultarlo con el filtro Archivado.`
              : declarar
              ? `El contador indica ${datos.entregados} números usados, pero no encontramos certificados, movimientos ni otros registros que los usen. Al anularlo, el rango queda fuera del listado habitual y sus números no vuelven a estar disponibles.`
              : cierre
              ? `Esta recepción ya se usó, así que no se puede eliminar. Puedes cerrar los ${datos.restantes} correlativos que quedan: no se volverán a usar y los certificados emitidos no cambian.${
                rango.hojas || rango.stickers ? ' Las hojas y los stickers sobrantes siguen en el inventario del tipo; si también se retiran, registra un ajuste en Kardex.' : ''}`
              : `Se descontarán ${rango.cantidad} correlativos${rango.hojas ? `, ${rango.hojas} hojas` : ''}${rango.stickers ? `, ${rango.stickers} stickers` : ''} del saldo de la sede. Lo que vino del Almacén central vuelve a él. El registro queda como anulado y no se puede recuperar.`}
          </p>
          {declarar && (
            <label className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              <input type="checkbox" checked={sinUso} onChange={(e) => setSinUso(e.target.checked)} className="mt-1" />
              <span>Declaro que los números del {rango.rangoInicio} al {rango.rangoFin} nunca se usaron en {rango.sede}, tampoco en hojas impresas.</span>
            </label>
          )}
          {datos.sedeSinNumeros && (
            <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {rango.sede} no tiene otro rango con números disponibles. Para poder emitir, registra una recepción por tipo.
            </p>
          )}
          {datos.dejaSinNumeros && (
            <label className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              <input type="checkbox" checked={entendido} onChange={(e) => setEntendido(e.target.checked)} className="mt-1" />
              <span>{rango.sede} emite con este rango. Entiendo que no podrá emitir certificados hasta registrar recepciones por tipo.</span>
            </label>
          )}
          <Etiqueta texto={textos.motivo}>
            <textarea rows={2} maxLength={500} required value={motivo} onChange={(e) => setMotivo(e.target.value)} className={campo} />
          </Etiqueta>
        </>
      )}
    </Modal>
  );
}
