import { useEffect, useRef, useState } from 'react';

/** Panel que se abre desde un botón. Se cierra con Escape, con un clic fuera o al salir con el teclado. */
export function useDesplegable<T extends HTMLElement = HTMLDivElement>() {
  const [abierto, setAbierto] = useState(false);
  const ref = useRef<T>(null);

  useEffect(() => {
    if (!abierto) return;
    const fuera = (e: Event) => { if (!ref.current?.contains(e.target as Node)) setAbierto(false); };
    const tecla = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setAbierto(false);
      ref.current?.querySelector<HTMLElement>('[aria-expanded]')?.focus();
    };
    document.addEventListener('mousedown', fuera);
    document.addEventListener('focusin', fuera);
    document.addEventListener('keydown', tecla);
    return () => {
      document.removeEventListener('mousedown', fuera);
      document.removeEventListener('focusin', fuera);
      document.removeEventListener('keydown', tecla);
    };
  }, [abierto]);

  return { abierto, setAbierto, ref };
}
