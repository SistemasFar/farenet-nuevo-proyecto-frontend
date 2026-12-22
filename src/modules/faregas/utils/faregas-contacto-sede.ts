import type { ContactoSede } from '../services/faregas-config.api';

/** Mismas reglas que el servidor: uno o varios teléfonos separados por "/" y un solo correo. */
export function validarContactoSede({ telefono, correo }: ContactoSede): Partial<ContactoSede> {
  const errores: Partial<ContactoSede> = {};
  const numeros = telefono.trim();
  const direccion = correo.trim();
  const telefonoCorrecto = numeros.length <= 100 && numeros.split('/').every((parte) => {
    const digitos = parte.replace(/\D/g, '').length;
    return /^\+?[\d\s()-]+$/.test(parte.trim()) && digitos >= 6 && digitos <= 15;
  });
  if (numeros && !telefonoCorrecto) errores.telefono = 'Use de 6 a 15 dígitos, por ejemplo 932601537.';
  if (direccion && (direccion.length > 150
    || !/^[A-Z0-9_%+-]+(?:\.[A-Z0-9_%+-]+)*@(?:[A-Z0-9](?:[A-Z0-9-]*[A-Z0-9])?\.)+[A-Z]{2,}$/i.test(direccion))) {
    errores.correo = 'Use un formato como cert_surco@faregas.pe.';
  }
  return errores;
}
