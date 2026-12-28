import { DIAS_CADUCIDAD_FICHAJE } from '../common/plazos';
import { TipoGarantia } from '../common/interfaces';

/*
 * Las fórmulas del Excel de garantías. El front tiene las que dependen de lo que se está
 * escribiendo (ALERTA y ESTADO DE PROCESO) en pages/garantias/utils/reglas.ts.
 */

/** Sin tipo indicado, lo decide la descripción: con «CAMP» es una campaña. */
export const tipoDe = (e: {
  tipo?: string;
  descripcion?: string;
}): TipoGarantia =>
  e.tipo === 'C' || e.tipo === 'W'
    ? e.tipo
    : /camp/i.test(e.descripcion ?? '')
      ? 'C'
      : 'W';

/** Días entre dos fechas AAAA-MM-DD; null si falta alguna o no es válida. */
export function diasEntre(desde: string, hasta: string): number | null {
  const dias =
    (Date.parse(hasta.slice(0, 10)) - Date.parse(desde.slice(0, 10))) /
    86_400_000;
  return Number.isNaN(dias) ? null : Math.round(dias);
}

interface DatosIncidencia {
  fecha: string;
  listo: boolean;
  fechaResolucion: string;
  ultimoFichaje: string;
}

/** Las columnas que se calculan en la hoja de incidencias. */
export function calcularIncidencia(
  i: DatosIncidencia,
  { enCampanas, enMecanica }: { enCampanas: boolean; enMecanica: boolean },
  hoy: string,
) {
  const desdeFichaje = diasEntre(i.ultimoFichaje, hoy);
  const resuelta = enCampanas || enMecanica;
  const quedan =
    resuelta || desdeFichaje === null
      ? null
      : DIAS_CADUCIDAD_FICHAJE - desdeFichaje;
  const caducado = quedan !== null && quedan <= 0;
  const hastaResolver = diasEntre(i.ultimoFichaje, i.fechaResolucion);
  return {
    estadoCampana: enCampanas ? 'RESUELTA' : '',
    estadoGarantiaMecanica: enMecanica ? 'RESUELTA' : '',
    estado: resuelta ? 'RESUELTA' : caducado ? 'CADUCADA' : '',
    /** Los que quedan para que caduque; es lo que muestra ESTADO mientras no lo está. */
    diasParaCaducar: caducado ? null : quedan,
    tiempoDesdeNotificacion: diasEntre(
      i.fecha,
      i.listo ? i.fechaResolucion : hoy,
    ),
    /** Se resolvió cuando el último fichaje ya había caducado. */
    caducada: hastaResolver !== null && hastaResolver >= DIAS_CADUCIDAD_FICHAJE,
    /** Se cierra al marcar LISTO o cuando su OR llega a Campañas o Mecánica. */
    pendiente: !i.listo && !resuelta,
  };
}
