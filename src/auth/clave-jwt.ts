import 'dotenv/config';

/**
 * Clave con la que se firman las sesiones. Sin una propia el servidor no arranca: quien la
 * conozca puede entrar como cualquier usuario.
 */
export function claveJwt(): string {
  const clave = process.env.JWT_SECRET ?? '';
  if (clave.length < 32 || clave.startsWith('generar_')) {
    throw new Error(
      'Falta JWT_SECRET en el archivo .env. Genera una con: node -e "console.log(require(\'crypto\').randomBytes(32).toString(\'hex\'))"',
    );
  }
  return clave;
}
