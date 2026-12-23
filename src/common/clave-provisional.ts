import { randomInt } from 'crypto';

// Sin caracteres que se confunden al dictarlos o copiarlos (0/O, 1/l/I)
const CARACTERES = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** Contraseña al azar para entrar la primera vez: después hay que cambiarla. */
export const claveProvisional = (): string =>
  Array.from({ length: 12 }, () => CARACTERES[randomInt(CARACTERES.length)]).join('');
