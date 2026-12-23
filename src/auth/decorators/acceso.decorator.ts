import { SetMetadata } from '@nestjs/common';

/**
 * - `listado`: cualquiera con sesión; el propio método limita los datos a su sección.
 * - `ver`: usuarios de la sección o, en renting, del taller.
 * - `tarjetas`: administradores de la sección y usuarios del taller.
 * - `editar`: administradores de la sección. `total`: administrador general.
 */
export type NivelAcceso = 'listado' | 'ver' | 'tarjetas' | 'editar' | 'total';

export const ACCESO_KEY = 'acceso';
export const Acceso = (nivel: NivelAcceso) => SetMetadata(ACCESO_KEY, nivel);
