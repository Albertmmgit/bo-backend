import { SetMetadata } from '@nestjs/common';

/**
 * - `listado`: cualquiera con sesión; el propio método limita los datos a su sección.
 * - `ver`: usuarios de la sección. `editar`: sus administradores. `total`: administrador general.
 */
export type NivelAcceso = 'listado' | 'ver' | 'editar' | 'total';

export const ACCESO_KEY = 'acceso';
export const Acceso = (nivel: NivelAcceso) => SetMetadata(ACCESO_KEY, nivel);
