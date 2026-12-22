import type { ComponentPropsWithoutRef } from 'react';

type TitleProps = ComponentPropsWithoutRef<'h1'> & { as?: 'h1' | 'h2' };

export function FaregasTitle({ as: Heading = 'h1', className, ...props }: TitleProps) {
  return <Heading {...props} className={['faregas-titulo', className].filter(Boolean).join(' ')} />;
}
