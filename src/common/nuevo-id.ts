import { randomBytes } from 'crypto';

/** Empieza por la fecha, para poder ordenar, y no coincide aunque se pidan dos a la vez. */
export const nuevoId = (prefijo = ''): string =>
  `${prefijo}${Date.now()}-${randomBytes(3).toString('hex')}`;
