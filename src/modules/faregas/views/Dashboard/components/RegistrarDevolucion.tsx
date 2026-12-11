import { useRef, useState, type FormEvent } from 'react';
import { faregasFetch } from '../../../services/faregas-http-client';

const input = 'block w-full rounded border border-slate-300 p-2';

export function RegistrarDevolucion({ onConfirmada }: { onConfirmada: () => void }) {
  const [lineas, setLineas] = useState(1);
  const [enviando, setEnviando] = useState(false);
  const [resultado, setResultado] = useState('');
  const solicitud = useRef<{ datos: string; id: string } | null>(null);

  async function confirmar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    if (enviando) return;
    const form = evento.currentTarget;
    const valores = new FormData(form);
    const valor = (campo: string) => String(valores.get(campo) || '').trim();
    const datos = {
      devolucionConfirmada: true,
      ordenPagoId: valor('orden'),
      creditoId: valor('nc') || null,
      fechaEfectiva: new Date(valor('fecha') + ':00-05:00').toISOString(),
      autorizacion: valor('autorizacion'),
      motivo: valor('motivo'),
      referencia: valor('referencia'),
      pagos: Array.from({ length: lineas }, (_, i) => ({
        pagoId: valor('pago' + i), importe: valor('importe' + i),
      })),
    };
    const huella = JSON.stringify(datos);
    if (solicitud.current?.datos !== huella) solicitud.current = { datos: huella, id: crypto.randomUUID() };
    setEnviando(true);
    setResultado('');
    try {
      await faregasFetch('/pagos/devoluciones', {
        method: 'POST', body: JSON.stringify({ ...datos, idempotencia: solicitud.current.id }),
      });
      setResultado('Devolución registrada en la fecha efectiva indicada.');
      form.reset();
      setLineas(1);
      solicitud.current = null;
      onConfirmada();
    } catch (error) {
      setResultado(error instanceof Error ? error.message : 'No se registró la devolución.');
    } finally {
      setEnviando(false);
    }
  }

  return (
    <details className="rounded-xl border border-slate-200 bg-white p-4">
      <summary className="cursor-pointer font-semibold">Registrar devolución confirmada</summary>
      <form className="mt-3 space-y-3" onSubmit={confirmar}>
        <p>Registra el reintegro después de entregar o transferir el dinero. Usa la fecha y hora de Lima.</p>
        <fieldset disabled={enviando} className="space-y-3">
          <div className="grid gap-2 sm:grid-cols-3">
            <label>ID de la orden<input className={input} name="orden" required inputMode="numeric" pattern="[1-9][0-9]*" /></label>
            <label>ID de la nota de crédito (si corresponde)<input className={input} name="nc" inputMode="numeric" pattern="[1-9][0-9]*" /></label>
            <label>Fecha y hora efectiva<input className={input} name="fecha" type="datetime-local" required /></label>
            <label>Referencia única del reintegro<input className={input} name="referencia" required maxLength={100} /></label>
            <label>Referencia de autorización<input className={input} name="autorizacion" required maxLength={150} /></label>
            <label>Motivo<input className={input} name="motivo" required maxLength={500} /></label>
          </div>
          {Array.from({ length: lineas }, (_, i) => (
            <div key={i} className="grid gap-2 sm:grid-cols-2">
              <label>ID del pago original {i + 1}<input className={input} name={'pago' + i} inputMode="numeric" pattern="[1-9][0-9]*" required /></label>
              <label>Importe devuelto (S/)<input className={input} name={'importe' + i} type="number" min="0.01" step="0.01" required /></label>
            </div>
          ))}
          <div className="flex flex-wrap gap-3">
            {lineas < 30 && <button type="button" className="rounded border px-3 py-2" onClick={() => setLineas(lineas + 1)}>Agregar pago original</button>}
            {lineas > 1 && <button type="button" className="rounded border px-3 py-2" onClick={() => setLineas(lineas - 1)}>Quitar última línea</button>}
            <button type="submit" className="rounded bg-blue-900 px-3 py-2 text-white">Confirmar reintegro efectuado</button>
          </div>
        </fieldset>
        {resultado && <p role="status">{resultado}</p>}
      </form>
    </details>
  );
}
