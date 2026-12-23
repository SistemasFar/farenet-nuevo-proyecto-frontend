import Swal from 'sweetalert2';

interface Opciones { titulo: string; texto: string; boton: string; peligro?: boolean }

const base = ({ titulo, texto, boton, peligro }: Opciones) => ({
  title: titulo, text: texto, icon: 'warning' as const, showCancelButton: true, confirmButtonText: boton, cancelButtonText: 'Cancelar',
  confirmButtonColor: peligro ? '#C8303E' : '#07358F', reverseButtons: true, focusCancel: true,
});

/** Diálogo de confirmación. Devuelve true solo si la persona acepta; el foco empieza en Cancelar. */
export const confirmar = async (opciones: Opciones) => (await Swal.fire(base(opciones))).isConfirmed;

/** Confirmación que exige escribir un motivo. Devuelve null si se cancela. */
export const confirmarConMotivo = async (opciones: Opciones) => {
  const r = await Swal.fire({
    ...base(opciones), input: 'textarea', inputLabel: 'Motivo', inputAttributes: { maxlength: '500' },
    inputValidator: (valor: string) => (valor?.trim() ? null : 'Indica el motivo.'),
  });
  return r.isConfirmed ? String(r.value).trim() : null;
};
