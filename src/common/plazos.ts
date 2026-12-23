import { Prioridad } from './interfaces';

/*
 * PLAZOS PROVISIONALES, en días naturales. Pendientes de definir con datos reales:
 * para cambiarlos basta con editar este archivo.
 */

/** Desde que se crea la tarjeta. Después se puede cambiar en cada una. */
export const DIAS_TARJETA: Record<Prioridad, number> = {
  alta: 3,
  media: 7,
  baja: 14,
};

/** Desde que se anota la incidencia en una tarjeta. */
export const DIAS_INCIDENCIA_TARJETA = 5;

/** Desde la fecha de la incidencia de garantía. */
export const DIAS_INCIDENCIA_GARANTIA = 10;

/** Una tarjeta sin cambios ni comentarios durante estos días se considera parada. */
export const DIAS_PARADA = 5;
