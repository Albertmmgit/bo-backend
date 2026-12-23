export const obtenerIniciales = (nombre: string): string => {
  const partes = nombre.trim().split(/\s+/);
  return (
    partes.length >= 2 ? partes[0][0] + partes[1][0] : nombre.slice(0, 2)
  ).toUpperCase();
};
