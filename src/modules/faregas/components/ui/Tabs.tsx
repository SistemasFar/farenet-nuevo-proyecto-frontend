import type { LucideIcon } from 'lucide-react';

export interface Pestana<T extends string> { id: T; texto: string; icono?: LucideIcon }

/** Pestañas de una pantalla. Con las flechas del teclado se pasa de una a otra. */
export function Tabs<T extends string>({ etiqueta, pestanas, activa, onChange, ajustadas = false }: {
  etiqueta: string; pestanas: readonly Pestana<T>[]; activa: T; onChange: (id: T) => void; ajustadas?: boolean;
}) {
  const mover = (e: React.KeyboardEvent<HTMLDivElement>) => {
    const paso = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!paso) return;
    const i = (pestanas.findIndex((p) => p.id === activa) + paso + pestanas.length) % pestanas.length;
    onChange(pestanas[i].id);
    (e.currentTarget.children[i] as HTMLElement).focus();
  };
  return (
    <div role="tablist" aria-label={etiqueta} onKeyDown={mover} className={`fg-pestanas ${ajustadas ? 'fg-pestanas--ajustadas' : ''}`}>
      {pestanas.map(({ id, texto, icono: Icono }) => (
        <button key={id} type="button" role="tab" aria-selected={activa === id} tabIndex={activa === id ? 0 : -1} data-activa={activa === id}
          onClick={() => onChange(id)} className="fg-pestana">
          {Icono && <Icono aria-hidden="true" size={17} />}{texto}
        </button>
      ))}
    </div>
  );
}
