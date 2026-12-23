/** Los datos de ejemplo y el usuario demo solo existen en desarrollo. */
export const enDesarrollo = (): boolean =>
  process.env.NODE_ENV === 'development';
