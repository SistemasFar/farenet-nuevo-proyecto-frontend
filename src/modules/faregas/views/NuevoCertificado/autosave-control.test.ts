import { describe, expect, it } from 'vitest';
import { ControlAutosave, crearSnapshotAutosave } from './autosave-control';

const A = crearSnapshotAutosave({ correo: 'a@laboratorio.test' });
const B = crearSnapshotAutosave({ correo: 'b@laboratorio.test' });

describe('ControlAutosave', () => {
  it('en un borrador distingue lo guardado de lo pendiente y no repite un envío en cola', () => {
    const control = new ControlAutosave();
    control.sembrar('FACTURACION', A);
    expect(control.preparar('FACTURACION', A)).toBe(false);
    expect(control.tieneCambiosPendientes('FACTURACION', B)).toBe(true);
    expect(control.preparar('FACTURACION', B)).toBe(true);
    expect(control.preparar('FACTURACION', B)).toBe(false);
    control.confirmar('FACTURACION', B);
    expect(control.tieneCambiosPendientes('FACTURACION', B)).toBe(false);
  });

  it('un envío fallido sigue pendiente y puede reintentarse', () => {
    const control = new ControlAutosave();
    control.sembrar('FACTURACION', A);
    control.preparar('FACTURACION', B);
    control.fallar('FACTURACION', B);
    expect(control.tieneCambiosPendientes('FACTURACION', B)).toBe(true);
    expect(control.preparar('FACTURACION', B)).toBe(true);
  });

  it('al cerrar el borrador descarta lo confirmado y lo que estaba en cola', () => {
    const control = new ControlAutosave();
    control.sembrar('FACTURACION', A);
    control.preparar('FACTURACION', B);
    control.cerrar();
    expect(control.estaPersistido('FACTURACION', A)).toBe(false);
    expect(control.preparar('FACTURACION', B)).toBe(true);
  });
});
