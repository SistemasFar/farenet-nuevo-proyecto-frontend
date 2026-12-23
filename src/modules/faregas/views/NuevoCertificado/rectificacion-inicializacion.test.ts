import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { tienePermisoRectificacion } from '../../utils/faregas-permisos-rectificacion';
import { obtenerPasoWizard, validarCargaRectificacion } from './rectificacion-inicializacion';

const fuenteWizard = readFileSync(new URL('./NuevoCertificadoView.tsx', import.meta.url), 'utf8');
const fuenteApiRectificacion = readFileSync(new URL('../../services/faregas-rectificaciones.api.ts', import.meta.url), 'utf8');

const certificadoValido = (tipo: string) => ({
  estado: 'EMITIDO',
  tipo: { clave: tipo },
  servicio: {
    codigo: tipo === 'CONFORMIDAD' ? '0391' : tipo === 'GNV_ANUAL' ? '0121' : '0122',
    nombre: `SERVICIO ${tipo}`,
    tipoFlujo: 'CERTIFICACION'
  },
  vehiculo: { placa: 'ABC123', categoria: 'M1' }
});

describe('inicialización del modo rectificación', () => {
  it.each(['GLP_ANUAL', 'GNV_ANUAL', 'CONFORMIDAD'])(
    'acepta un certificado emitido %s con servicio y datos originales',
    (tipo) => {
      expect(validarCargaRectificacion(certificadoValido(tipo))).toBeNull();
    }
  );

  it('tolera que el catálogo visual todavía no esté cargado porque usa el servicio persistido', () => {
    const datos = certificadoValido('GLP_ANUAL');

    expect(validarCargaRectificacion(datos)).toBeNull();
  });

  it('informa específicamente un servicio persistido incompleto', () => {
    expect(validarCargaRectificacion({
      ...certificadoValido('GLP_ANUAL'),
      servicio: null
    })).toContain('servicio operativo completo');
  });

  it('informa específicamente cuando faltan los datos originales del vehículo', () => {
    expect(validarCargaRectificacion({
      ...certificadoValido('GNV_ANUAL'),
      vehiculo: null
    })).toContain('registro original del vehículo');
  });

  it('acepta una inspección de taller sin registro vehicular', () => {
    expect(validarCargaRectificacion({
      estado: 'EMITIDO',
      tipo: { clave: 'GLP_ANUAL' },
      servicio: { codigo: '0422', nombre: 'INSPECCIÓN DE TALLER GLP', tipoFlujo: 'TALLER_INSPECCION' },
      vehiculo: null
    })).toBeNull();
  });

  it('no intenta leer id cuando el índice anterior queda fuera del wizard de rectificación', () => {
    const pasosRectificacion = [
      { id: 'datos_iniciales' },
      { id: 'vehiculo' },
      { id: 'previsualizacion' },
      { id: 'rectificacion' }
    ];

    expect(obtenerPasoWizard(pasosRectificacion, 4)).toBeNull();
    expect(obtenerPasoWizard(pasosRectificacion, 0)?.id).toBe('datos_iniciales');
  });

  it('reinicia la instancia del wizard cuando cambia la ruta entre consulta y rectificación', () => {
    expect(fuenteWizard).toContain('<NuevoCertificadoWizard key={location.pathname} />');
  });

  it('el certificado emitido no ofrece rectificar y conserva sus demás acciones', () => {
    expect(fuenteWizard).not.toContain('RECTIFICAR CERTIFICADO');
    expect(fuenteWizard).not.toMatch(/navigate\([^)]*\/rectificar/);
    expect(fuenteWizard).toContain("certificadoEstado === 'EMITIDO' && currentStepIndex === STEPS.length - 1 && facturacion?.enlacePdf");
  });

  it('espera la carga del certificado y del contexto antes de renderizar sus pasos', () => {
    expect(fuenteWizard).toContain('loadingRegistro || loadingContextoRectificacion');
    expect(fuenteWizard).toContain('const pasoActual = obtenerPasoWizard(STEPS, currentStepIndex)');
    expect(fuenteWizard).not.toContain("{STEPS[currentStepIndex].id === 'rectificacion'");
  });

  it('envía una solicitud o aplica directamente según el permiso, sin pasar por pago o facturación', () => {
    expect(fuenteWizard).toContain('faregasRectificacionesApi.crearSolicitud');
    expect(fuenteWizard).toContain('Enviar solicitud de rectificación');
    expect(fuenteWizard).toMatch(/puedeSolicitarRectificacion && \(\s*<button/);
    expect(fuenteWizard).toMatch(/puedeRectificarDirectamente && \(\s*<button/);
    expect(tienePermisoRectificacion(['MENU_INICIO', 'FAREGAS_SOLICITUD_CREAR'], 'SOLICITAR')).toBe(true);
    expect(tienePermisoRectificacion(['MENU_INICIO', 'FAREGAS_SOLICITUD_CREAR'], 'DIRECTA')).toBe(false);
    expect(tienePermisoRectificacion(['MENU_INICIO', 'FAREGAS_CERTIFICADO_RECTIFICAR_EJECUTAR'], 'DIRECTA')).toBe(true);
    expect(tienePermisoRectificacion(['FAREGAS_SOLICITUD_CREAR'], 'SOLICITAR')).toBe(false);
    expect(tienePermisoRectificacion(['MENU_INICIO', 'FAREGAS_SOLICITUD_ADMINISTRAR'], 'DIRECTA')).toBe(false);
    expect(fuenteWizard).toContain('faregasRectificacionesApi.ejecutarDirecta');
    expect(fuenteWizard).toContain('Guardar rectificación y emitir certificado');
    expect(fuenteWizard).not.toContain('enviarSolicitudRectificacion');
    expect(fuenteWizard).not.toContain('RECTIFICACIÓN EN CURSO');
    expect(fuenteApiRectificacion).toContain('/rectificacion/directa');
    expect(fuenteApiRectificacion).toContain('versionBase: number');
    expect(fuenteWizard).toContain('versionBase');
    expect(fuenteWizard).toContain("{ id: 'rectificacion', label: 'Confirmar Rectificación'");
  });
});
