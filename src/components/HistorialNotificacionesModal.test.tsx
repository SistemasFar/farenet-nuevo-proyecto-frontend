// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { NotificationHistory } from './NotificationHistory';
import {
  estadoEjecucion,
  eventoNotificacion,
  motivoNotaLegible,
  nombreUsuarioLegible,
  resumenNotificacion,
  operacionLegible,
  etiquetaEstadoNotificacion,
  obtenerPaginasVisibles,
  tituloNotificacionLegible,
  type NotificacionHistorial,
} from './historial-notificaciones.utils';

describe('HistorialNotificacionesModal enriquecido', () => {
  it('muestra el nombre completo y nunca lo deduce del login', () => {
    expect(nombreUsuarioLegible('Grace Ibarra', 'gibarra')).toBe('Grace Ibarra');
    expect(nombreUsuarioLegible('gibarra', 'gibarra')).toBe('gibarra (sin nombre registrado)');
    expect(nombreUsuarioLegible('SISTEMA', 'SISTEMA')).toBe('SISTEMA');
  });

  it('identifica la operación y el motivo SUNAT de la nota', () => {
    expect(operacionLegible({
      solicitud_tipo_operacion: 'EMITIR_NOTA_CREDITO',
      motivo_nota_codigo: '02',
    } as NotificacionHistorial)).toBe('Nota de crédito');
    expect(motivoNotaLegible('03')).toBe('03 — Corrección por error en la descripción');
  });

  it('distingue estado, aprobación y rechazo con etiquetas claras', () => {
    expect(etiquetaEstadoNotificacion('PENDIENTE_APROBACION')).toBe('Pendiente de aprobación');
    expect(tituloNotificacionLegible({ estado_solicitud: 'RECHAZADA' } as NotificacionHistorial))
      .toBe('Solicitud rechazada');
    expect(tituloNotificacionLegible({
      estado_solicitud: 'APROBADA',
      solicitud_tipo_operacion: 'EMITIR_NOTA_CREDITO',
    } as NotificacionHistorial)).toBe('Nota de crédito aprobada');
  });

  it('una nota aprobada no se presenta como emitida', () => {
    expect(['PENDIENTE_APROBACION', 'APROBADA', 'EN_EJECUCION', 'COMPLETADA'].map((estado_solicitud) =>
      estadoEjecucion({ estado_solicitud } as NotificacionHistorial))).toEqual([null, 'Por ejecutar', 'En proceso', 'Completada']);
  });

  it('resume cada aviso con datos reales, también los registros con el texto anterior', () => {
    expect(resumenNotificacion({
      tipo: 'CORTESIA_EMITIDA', certificado_numero: 'DG-41-000064', planta_nombre: 'INDEPENDENCIA', creador_username: 'gibarra',
      creador_nombre: 'GRACE IBARRA', mensaje: 'El usuario gibarra emitió un certificado de cortesía.',
    } as NotificacionHistorial)).toEqual(['DG-41-000064 · INDEPENDENCIA', 'Operador: GRACE IBARRA']);
    expect(resumenNotificacion({
      tipo: 'SOLICITUD_APROBADA', estado_solicitud: 'APROBADA', comprobante_numero: 'BBB1-00000019', planta_nombre: 'SURCO',
      autorizador_username: 'jperez', autorizador_nombre: 'JUAN PÉREZ',
    } as NotificacionHistorial)).toEqual(['Comprobante: BBB1-00000019 · SURCO', 'Autorizó: JUAN PÉREZ']);
    expect(resumenNotificacion({
      tipo: 'CORRELATIVO_STOCK', titulo: 'Stock bajo de hojas', mensaje: 'DG-41 GLP · SURCO\n35 hojas disponibles.',
    } as NotificacionHistorial)).toEqual(['DG-41 GLP · SURCO', '35 hojas disponibles.']);
    expect(eventoNotificacion({ tipo: 'CORRELATIVO_STOCK', titulo: 'Sin hojas disponibles' } as NotificacionHistorial)).toBe('sinStock');
  });

  it('el historial separa solicitante, autorizador y ejecutor', () => {
    const host = document.createElement('div');
    host.innerHTML = renderToStaticMarkup(<NotificationHistory notificaciones={[{
      id: 1, tipo: 'SOLICITUD_APROBADA', titulo: '', mensaje: '', fecha_creacion: '2026-12-23T15:00:00Z', leida: true, solicitud_id: 9,
      solicitud_tipo_operacion: 'EMITIR_NOTA_CREDITO', estado_solicitud: 'EN_EJECUCION', motivo_nota_codigo: '03',
      solicitante_nombre: 'GRACE IBARRA', solicitante_username: 'gibarra', autorizador_nombre: 'JUAN PÉREZ', autorizador_username: 'jperez',
      autorizador_perfil: 'Supervisor', fecha_decision: '2026-12-23T16:00:00Z', ejecutor_nombre: 'ANA RUIZ', ejecutor_username: 'aruiz',
    } as NotificacionHistorial]} />);
    const dato = (titulo: string) => [...host.querySelectorAll('dt')].find((e) => e.textContent === titulo)?.nextElementSibling?.textContent;
    expect(host.querySelector('h3')?.textContent).toBe('Nota de crédito aprobada');
    expect([dato('Solicitado por'), dato('Autorizado por'), dato('Ejecutado por')]).toEqual(['GRACE IBARRA', 'JUAN PÉREZSupervisor', 'ANA RUIZ']);
    expect([dato('Estado de la solicitud'), dato('Estado de ejecución')]).toEqual(['Aprobada', 'En proceso']);
    expect(dato('Motivo')).toBe('03 — Corrección por error en la descripción');
  });

  it('muestra páginas numeradas y compacta historiales extensos', () => {
    expect(obtenerPaginasVisibles(2, 3)).toEqual([1, 2, 3]);
    expect(obtenerPaginasVisibles(6, 12)).toEqual([1, 'ellipsis', 5, 6, 7, 'ellipsis', 12]);
    expect(obtenerPaginasVisibles(1, 1)).toEqual([1]);
  });

});
