import { useEffect, useLayoutEffect, useRef, useState } from 'react';

const DEMORA_MS = 350;

/** Dibuja con el estilo de FAREGAS el `title` de cualquier control. Mientras se ve, retira el del navegador para no repetirlo. */
export function Pistas() {
  const [pista, setPista] = useState<{ texto: string; de: DOMRect } | null>(null);
  const [lugar, setLugar] = useState({ top: 0, left: 0 });
  const cuadro = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let origen: HTMLElement | null = null;
    let texto = '';
    let espera = 0;
    const quitar = () => {
      window.clearTimeout(espera);
      if (origen && !origen.title) origen.title = texto;
      origen = null;
      setPista(null);
    };
    const mostrar = (e: Event) => {
      const el = (e.target as Element | null)?.closest?.<HTMLElement>('[title]');
      if (origen && origen.contains(e.target as Node) && (!el || el === origen)) return;
      quitar();
      if (!el?.title || el instanceof HTMLIFrameElement || (e.type === 'focusin' && !el.matches(':focus-visible'))) return;
      origen = el;
      texto = el.title;
      espera = window.setTimeout(() => {
        if (!el.isConnected) return;
        el.title = '';
        setPista({ texto, de: el.getBoundingClientRect() });
      }, DEMORA_MS);
    };
    const eventos = ['pointerdown', 'keydown', 'scroll', 'focusout'];
    document.addEventListener('pointerover', mostrar);
    document.addEventListener('focusin', mostrar);
    eventos.forEach((n) => document.addEventListener(n, quitar, true));
    return () => {
      quitar();
      document.removeEventListener('pointerover', mostrar);
      document.removeEventListener('focusin', mostrar);
      eventos.forEach((n) => document.removeEventListener(n, quitar, true));
    };
  }, []);

  useLayoutEffect(() => {
    if (!pista || !cuadro.current) return;
    const { offsetWidth: ancho, offsetHeight: alto } = cuadro.current;
    const arriba = pista.de.top - alto - 8;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLugar({
      top: arriba >= 8 ? arriba : pista.de.bottom + 8,
      left: Math.max(8, Math.min(pista.de.left + pista.de.width / 2 - ancho / 2, window.innerWidth - ancho - 8)),
    });
  }, [pista]);

  return pista && <div ref={cuadro} role="tooltip" className="fg-pista" style={lugar}>{pista.texto}</div>;
}
