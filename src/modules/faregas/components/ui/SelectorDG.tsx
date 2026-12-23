import { useId } from 'react';
import { Check } from 'lucide-react';
import { nombreCorrelativo } from '../../utils/correlativo-dg';

/** Elige un tipo de correlativo con tarjetas. Por dentro son opciones nativas: se recorren con las flechas del teclado. */
export function SelectorDG({ series, valor, onElegir, disabled = false }: {
  series: { serie: string; detalle?: string }[]; valor: string; onElegir: (serie: string) => void; disabled?: boolean;
}) {
  const nombre = useId();
  return (
    <fieldset className="fg-selector-dg" disabled={disabled}>
      <legend>Tipo de correlativo</legend>
      <div>
        {series.map(({ serie, detalle }) => {
          const [codigo, ...resto] = nombreCorrelativo(serie).split(' ');
          return (
            <label key={serie} className="fg-dg">
              <input type="radio" name={nombre} value={serie} checked={valor === serie} onChange={() => onElegir(serie)} aria-label={nombreCorrelativo(serie)} />
              <span className="fg-dg-nombre"><strong>{codigo}</strong> {resto.join(' ')}</span>
              {detalle && <span className="fg-dg-detalle">{detalle}</span>}
              <Check aria-hidden="true" size={16} strokeWidth={3} className="fg-dg-marca" />
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
