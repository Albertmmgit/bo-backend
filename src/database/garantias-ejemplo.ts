import { hoy, sumarDias } from '../common/fechas';
import {
  ExpedienteGarantiaEntity,
  IncidenciaGarantiaEntity,
  PwaGarantiaEntity,
} from './entities';

/** Fechas respecto a hoy, para que se vean incidencias a punto de caducar. */
const hace = (dias: number) => sumarDias(hoy(), -dias);
const enviadoHace = (dias: number) => new Date(`${hace(dias)}T12:00:00`);

const FALTAN_FOTOS = 'FALTAN FOTOS O VIDEOS DE LA REPARACION (WRIS)';

const sinEnviar: Partial<ExpedienteGarantiaEntity>[] = [
  { or: '27400110', fechaApertura: hace(12), taller: '501', matricula: '1234KBC', descripcion: 'CAMPAÑA 60D012', campana: '60D012', ultimoFichaje: hace(8) },
  { or: '27400125', fechaApertura: hace(11), taller: '510', matricula: '5678LMN', descripcion: 'CAMPAÑA 61D052', campana: '61D052', ultimoFichaje: hace(9) },
  { or: '27400131', fechaApertura: hace(10), taller: '510', matricula: '9012PQR', descripcion: 'La pantalla se reinicia sola', ultimoFichaje: hace(6) },
  { or: '27400148', fechaApertura: hace(35), taller: 'B01', matricula: '3456JZX', descripcion: 'El aire acondicionado no enfría', ultimoFichaje: hace(33) },
  { or: '27400152', fechaApertura: hace(7), taller: '501', matricula: '7890MNB', descripcion: 'Ruido al frenar en el eje delantero', ultimoFichaje: hace(5) },
  { or: '27400167', fechaApertura: hace(5), taller: 'B01', matricula: '2468KLP', descripcion: 'Cámara de marcha atrás sin imagen', ultimoFichaje: hace(4) },
];

const enviados: Partial<ExpedienteGarantiaEntity>[] = [
  { or: '27180622', fechaApertura: hace(60), fechaEnvio: enviadoHace(50), taller: '501', matricula: '5678LMN', descripcion: 'CAMPAÑA 61D052', campana: '61D052', fichero: '43300101', estadoReclamacion: 'APROBADO' },
  { or: '27180630', fechaApertura: hace(58), fechaEnvio: enviadoHace(49), taller: '510', matricula: '4321LRT', descripcion: 'CAMPAÑA 40DC18', campana: '40DC18', fichero: '43300101', estadoReclamacion: 'APROBADO' },
  { or: '27232022', fechaApertura: hace(45), fechaEnvio: enviadoHace(38), taller: '501', matricula: '8642MGH', descripcion: 'CAMPAÑA 60D012', campana: '60D012', fichero: '43300118', estadoReclamacion: 'ENVIADO' },
  { or: '27240018', fechaApertura: hace(56), fechaEnvio: enviadoHace(47), taller: '510', matricula: '1357LCD', descripcion: 'El limpiaparabrisas no funciona correctamente', estadoWris: 'ENVIADO', fichero: '43300105', estadoReclamacion: 'APROBADO', motivo: FALTAN_FOTOS, observaciones: 'Se cambia el motor del limpiaparabrisas' },
  { or: '27240033', fechaApertura: hace(52), fechaEnvio: enviadoHace(44), taller: '501', matricula: '9753KVW', descripcion: 'El elevalunas del conductor no baja', estadoWris: 'ENVIADO', fichero: '43300109', estadoReclamacion: 'APROBADO', observacionesAdicionales: 'El kilometraje no coincide con el de WRIS' },
  { or: '27240047', fechaApertura: hace(48), fechaEnvio: enviadoHace(41), taller: 'B01', matricula: '6420MBS', descripcion: 'Vibración a alta velocidad', estadoWris: 'COMPLETADO', fichero: '43300112', estadoReclamacion: 'DEVUELTA', motivo: 'FALTAN DATOS' },
  { or: '27240059', fechaApertura: hace(40), fechaEnvio: enviadoHace(33), taller: '510', matricula: '8080LZT', descripcion: 'Aviso de avería en el sistema híbrido', estadoWris: 'ENVIADO', fichero: '43300120', estadoReclamacion: 'SUSPENSO' },
];

export const expedientesEjemplo = (): Partial<ExpedienteGarantiaEntity>[] =>
  [
    ...sinEnviar,
    ...enviados.map((e) => ({ ...e, estadoEnvio: 'ENVIADO' as const })),
  ].map((e, i) => ({
    ...e,
    expediente: `GAR-2026-${String(i + 1).padStart(4, '0')}`,
  }));

export const pwaEjemplo = (): Partial<PwaGarantiaEntity>[] => [
  { id: 'pwa-1', or: '27240018', fechaOr: hace(56), envioPwa: hace(48), taller: '510', matricula: '1357LCD', bastidor: 'EJEMPLO0000000001', descripcion: 'El limpiaparabrisas no funciona correctamente', motivo: 'B:REPARACION SUPERIOR 2,000 €', costo: 2150.4, estado: 'APROBADO', numeroAutorizacion: 'Z001', fechaAprobacion: hace(47) },
  { id: 'pwa-2', or: '27240047', fechaOr: hace(48), envioPwa: hace(42), taller: 'B01', matricula: '6420MBS', bastidor: 'EJEMPLO0000000002', descripcion: 'Vibración a alta velocidad', motivo: '4:RECLAMACIÓN FUERA PLAZO', costo: 201.2, estado: 'ENVIADO' },
  { id: 'pwa-3', or: '27400148', fechaOr: hace(35), envioPwa: hace(3), taller: 'B01', matricula: '3456JZX', bastidor: 'EJEMPLO0000000003', descripcion: 'El aire acondicionado no enfría', motivo: '4:RECLAMACIÓN FUERA PLAZO', costo: 640.2, estado: 'ENVIADO' },
];

export const incidenciasEjemplo = (): Partial<IncidenciaGarantiaEntity>[] => [
  { id: 'inc-2026-0001', or: '27180622', fecha: hace(59), taller: '501', tipo: 'C', incidencia: 'NO ESPECIFICO CAMPAÑA', comunicacion: 'SE ENVIO MAIL', listo: true, fechaResolucion: hace(51), incidenciaComunicada: true, observaciones: '61D052' },
  { id: 'inc-2026-0002', or: '27240018', fecha: hace(54), taller: '510', tipo: 'W', incidencia: 'NO ESTAN CARGADOS LOS MATERIALES', comunicacion: 'SE ENVIO MAIL', listo: true, fechaResolucion: hace(48), incidenciaComunicada: true },
  { id: 'inc-2026-0003', or: '27240059', fecha: hace(39), taller: '510', tipo: 'W', incidencia: 'WRIS NO REALIZADO', comunicacion: 'SE ENVIO MAIL', incidenciaComunicada: true },
  { id: 'inc-2026-0004', or: '27310502', fecha: hace(38), taller: 'B01', tipo: 'W', incidencia: 'OPERADOR NO FICHADO', comunicacion: 'SE ENVIO MAIL', listo: true, fechaResolucion: hace(2), ultimoFichaje: hace(40), incidenciaComunicada: true },
  { id: 'inc-2026-0005', or: '27400148', expediente: 'GAR-2026-0004', fecha: hace(30), taller: 'B01', tipo: 'W', incidencia: 'FALTAN DATOS', comunicacion: 'SE ENVIO MAIL', ultimoFichaje: hace(33), incidenciaComunicada: true },
  { id: 'inc-2026-0006', or: '27400125', expediente: 'GAR-2026-0002', fecha: hace(4), taller: '510', tipo: 'C', incidencia: 'CAMPAÑA YA REALIZADA NO VERIFICADA', ultimoFichaje: hace(9) },
  { id: 'inc-2026-0007', or: '27400152', expediente: 'GAR-2026-0005', fecha: hace(2), taller: '501', tipo: 'W', incidencia: 'MATERIALES INCOMPLETOS', ultimoFichaje: hace(5) },
];
