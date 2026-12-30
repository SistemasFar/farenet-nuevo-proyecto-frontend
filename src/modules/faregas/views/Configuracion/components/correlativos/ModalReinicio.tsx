import { useCallback, useRef, useState } from 'react';
import { RotateCcw } from 'lucide-react';
import { faregasCorrelativosSedeApi as api, type ResultadoReinicio } from '../../../../services/faregas-correlativos-sede.api';
import { Alert } from '../../../../components/ui/Alert';
import { confirmar } from '../../../../components/ui/confirmar';
import { Etiqueta, Modal, Tabla } from './comun';
import { campo, codigoError, mensajeError, nombreSerie, rango, useConsulta } from './utilidades';

const PALABRA = 'REINICIAR';
const OPCIONES = [['TODOS', 'Todos los tipos'], ['22', 'DG-22 GNV'], ['39', 'DG-39 Conformidad'], ['41', 'DG-41 GLP']] as const;

/**
 * Cierra el ciclo de numeración y abre otro. Primero muestra la situación real de lo elegido; el servidor vuelve a comprobarla
 * al confirmar y rechaza la operación si algo cambió desde entonces.
 */
export function ModalReinicio({ onCerrar, onListo }: { onCerrar: () => void; onListo: (resultado: ResultadoReinicio) => void }) {
  const [tipos, setTipos] = useState<string>('');
  const [motivo, setMotivo] = useState('');
  const [palabra, setPalabra] = useState('');
  const [retirarMaterial, setRetirarMaterial] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);
  const idempotencia = useRef(crypto.randomUUID());
  const { datos, error: errorLectura, cargando } = useConsulta(useCallback(async () => (tipos ? { tipos, resumen: await api.resumenReinicio(tipos) } : null), [tipos]), version);
  const resumen = datos && datos.tipos === tipos ? datos.resumen : null;
  const material = resumen ? resumen.hojas + resumen.stickers : 0;
  const listo = Boolean(resumen?.permitido && !cargando && motivo.trim() && palabra.trim() === PALABRA && (!material || retirarMaterial));

  const elegir = (valor: string) => { setTipos(valor); setRetirarMaterial(false); setPalabra(''); setError(''); idempotencia.current = crypto.randomUUID(); };
  const reiniciar = async () => {
    if (!listo || !resumen || guardando) return;
    const nombres = resumen.tipos.map((t) => t.etiqueta).join(', ');
    if (!await confirmar({ titulo: '¿Reiniciar los correlativos?', texto: `Se cierra el ciclo actual de ${nombres}. No se puede deshacer desde el sistema.`, boton: 'Reiniciar correlativos', peligro: true })) return;
    setGuardando(true); setError('');
    try {
      onListo(await api.reiniciarCorrelativos({
        tipos: tipos === 'TODOS' ? 'TODOS' : [tipos], motivo: motivo.trim(), palabra: PALABRA, confirmado: true, retirarMaterial, idempotencia: idempotencia.current, huella: resumen.huella,
      }));
    } catch (e) {
      setError(mensajeError(e)); setGuardando(false);
      // Los datos cambiaron desde la revisión: se muestra la situación nueva y hay que volver a confirmarla.
      if (codigoError(e)) { idempotencia.current = crypto.randomUUID(); setPalabra(''); setVersion((v) => v + 1); }
    }
  };

  return (
    <Modal icono={RotateCcw} ancha titulo="Reiniciar rangos de correlativos" detalle="Abre un ciclo nuevo de numeración" guardando={guardando} bloqueado={!listo}
      textoGuardar="Reiniciar correlativos" peligro onCerrar={onCerrar} onGuardar={() => { void reiniciar(); }}>
      <Etiqueta texto="Qué reiniciar">
        <select value={tipos} disabled={guardando} onChange={(e) => elegir(e.target.value)} className={campo}>
          <option value="">Seleccione</option>{OPCIONES.map(([valor, texto]) => <option key={valor} value={valor}>{texto}</option>)}
        </select>
      </Etiqueta>
      {tipos && errorLectura && <Alert tipo="error">{errorLectura}</Alert>}
      {tipos && !errorLectura && !resumen && <p role="status" className="text-sm text-slate-500">Revisando la situación actual…</p>}
      {resumen && <>
        <Tabla columnas={['Tipo', 'Ciclo', 'Rangos activos', 'Disponibles', 'Utilizados', 'Reservados', 'Hojas', 'Stickers']} cargando={false} error="" vacio="" filas={resumen.tipos.length}>
          {resumen.tipos.map((t) => <tr key={t.serie} className="border-b border-slate-100">
            <td className="whitespace-nowrap p-3 font-bold">{t.etiqueta}</td><td className="whitespace-nowrap p-3">{t.ciclo} → {t.cicloNuevo}</td><td className="p-3">{t.rangosActivos}</td><td className="p-3">{t.disponibles}</td>
            <td className="p-3">{t.utilizados}</td><td className="p-3">{t.reservados}</td><td className="p-3">{t.hojas}</td><td className="p-3">{t.stickers}</td>
          </tr>)}
        </Tabla>
        <dl className="space-y-1 text-sm">{resumen.tipos.map((t) => <div key={t.serie} className="flex flex-wrap gap-x-2"><dt className="font-semibold">{nombreSerie(t.serie)}, sedes:</dt><dd>{t.sedes.join(', ') || 'ninguna'}</dd></div>)}</dl>
        {resumen.rangosSinTipo.length > 0 && <Alert tipo="aviso">También se cierran {resumen.rangosSinTipo.length} rangos antiguos sin tipo: {resumen.rangosSinTipo.map((r) => `${r.sede} ${rango(r.desde, r.hasta)}`).join('; ')}.</Alert>}
        {resumen.bloqueos.length > 0
          ? <Alert tipo="error"><b>Hay operaciones pendientes. Resuélvelas antes de reiniciar:</b><ul className="mt-1 list-inside list-disc">{resumen.bloqueos.map((b) => <li key={`${b.codigo}-${b.serie}`}>{b.mensaje}</li>)}</ul></Alert>
          : <>
            <Alert tipo="aviso">Esta operación cerrará el ciclo actual de numeración y permitirá registrar nuevamente los rangos de correlativos. Los certificados emitidos y el historial anterior se conservarán.</Alert>
            {material > 0 && <label className="flex items-start gap-2 rounded-lg border border-amber-300 p-3 text-sm">
              <input type="checkbox" className="mt-1" checked={retirarMaterial} disabled={guardando} onChange={(e) => setRetirarMaterial(e.target.checked)} />
              <span>Quedan <b>{resumen.hojas} hojas</b> y <b>{resumen.stickers} stickers</b> en stock. Confirmo que se retiran junto con el ciclo. El retiro queda en el Kardex.</span></label>}
            <Etiqueta texto="Motivo"><textarea className={campo} rows={2} maxLength={500} value={motivo} disabled={guardando} onChange={(e) => setMotivo(e.target.value)} /></Etiqueta>
            <Etiqueta texto={`Escribe ${PALABRA} para continuar`}><input className={campo} autoComplete="off" value={palabra} disabled={guardando} onChange={(e) => setPalabra(e.target.value.toUpperCase())} /></Etiqueta>
          </>}
      </>}
      {error && <Alert tipo="error">{error}</Alert>}
    </Modal>
  );
}
