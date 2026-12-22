import { useEffect } from 'react';

/** Diferencia mínima, en píxeles CSS, para considerar que hay un teclado en pantalla. */
const ALTO_MINIMO_TECLADO = 120;

const esEditable = (elemento: Element | null): elemento is HTMLElement =>
  elemento instanceof HTMLElement
  && (elemento.isContentEditable || elemento.matches('textarea, select, input:not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"])'));

/**
 * En los teléfonos, el teclado tapa la parte inferior de la página sin cambiar
 * el alto que ve el CSS. Este hook publica el alto realmente visible para que
 * el contenido, las ventanas y sus botones queden por encima del teclado, y lo
 * retira en cuanto el teclado se cierra. Solo afecta a la presentación.
 */
export function useAltoVisible() {
  useEffect(() => {
    const visor = window.visualViewport;
    if (!visor) return;

    const raiz = document.documentElement;
    let cuadro = 0;

    const limpiar = () => {
      delete raiz.dataset.fgTeclado;
      raiz.style.removeProperty('--fg-alto-visible');
      raiz.style.removeProperty('--fg-desfase-visible');
    };

    const aplicar = () => {
      cuadro = 0;
      const campo = document.activeElement;
      const tecladoAbierto = visor.scale <= 1.05
        && esEditable(campo)
        && window.innerHeight - visor.height > ALTO_MINIMO_TECLADO;

      if (!tecladoAbierto) {
        limpiar();
        return;
      }

      const recienAbierto = raiz.dataset.fgTeclado === undefined;
      raiz.dataset.fgTeclado = '';
      raiz.style.setProperty('--fg-alto-visible', `${Math.round(visor.height)}px`);
      raiz.style.setProperty('--fg-desfase-visible', `${Math.max(0, Math.round(visor.offsetTop))}px`);
      if (recienAbierto) campo.scrollIntoView({ block: 'center', inline: 'nearest' });
    };

    const programar = () => {
      if (!cuadro) cuadro = requestAnimationFrame(aplicar);
    };

    visor.addEventListener('resize', programar);
    visor.addEventListener('scroll', programar);
    document.addEventListener('focusout', programar);

    return () => {
      visor.removeEventListener('resize', programar);
      visor.removeEventListener('scroll', programar);
      document.removeEventListener('focusout', programar);
      if (cuadro) cancelAnimationFrame(cuadro);
      limpiar();
    };
  }, []);
}
