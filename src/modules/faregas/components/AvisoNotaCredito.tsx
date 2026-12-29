import { ReceiptText } from 'lucide-react';
import { mensajeNotaCreditoTotal, type NotaCreditoTotal } from '../utils/nota-credito-certificado';
import { Button } from './ui/Button';

/** Reemplaza por completo la consulta del certificado cuando su nota de crédito total ya lo dejó sin efecto. */
export function AvisoNotaCredito({ numero, nota, onVerNota, onVolver }: {
  numero?: string | null; nota: NotaCreditoTotal; onVerNota: () => void; onVolver: () => void;
}) {
  return (
    <div role="alert" className="flex flex-col items-center gap-4 rounded-xl border border-amber-300 bg-amber-50 p-8 text-center">
      <ReceiptText className="h-8 w-8 text-amber-700" />
      <p className="text-base font-bold text-amber-900">{mensajeNotaCreditoTotal(numero, nota)}</p>
      <div className="flex flex-wrap justify-center gap-3">
        <Button variante="destacado" onClick={onVerNota}>Ver nota de crédito</Button>
        <Button variante="secundario" onClick={onVolver}>Volver</Button>
      </div>
    </div>
  );
}
