import { SetMetadata } from '@nestjs/common';

export const PASSWORD_PROVISIONAL_KEY = 'conPasswordProvisional';

/** Ruta disponible antes de cambiar la contraseña provisional. Las demás responden 403. */
export const ConPasswordProvisional = () =>
  SetMetadata(PASSWORD_PROVISIONAL_KEY, true);
