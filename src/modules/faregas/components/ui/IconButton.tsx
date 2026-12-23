import type { ComponentPropsWithoutRef } from 'react';
import { ACCIONES, type Accion } from './acciones';

type IconButtonProps = ComponentPropsWithoutRef<'button'> & { accion: Accion; title: string; girando?: boolean };

/** Botón de acción de tablas y fichas. El icono y el color salen de la acción; `children` agrega un texto junto al icono. */
export function IconButton({ accion, title, girando = false, className, children, type = 'button', ...props }: IconButtonProps) {
  const { icono: Icono, tono } = ACCIONES[accion];
  return (
    <button type={type} title={title} aria-label={children ? undefined : title} {...props} data-tono={tono} className={['fg-icono', className].filter(Boolean).join(' ')}>
      <Icono aria-hidden="true" className={girando ? 'animate-spin' : undefined} />{children}
    </button>
  );
}
