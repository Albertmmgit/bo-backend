/** Los datos de ejemplo y el usuario demo solo existen en desarrollo. */
export const enDesarrollo = (): boolean =>
  process.env.NODE_ENV === 'development';

/**
 * Versión de pruebas publicada en un servidor sin disco: cada vez que arranca con la base de
 * datos vacía carga los datos de ejemplo y los usuarios de prueba, con la clave CLAVE_PRUEBAS.
 */
export const enPruebas = (): boolean => process.env.MODO_PRUEBAS === 'true';
