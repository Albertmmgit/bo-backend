import { ForbiddenException } from '@nestjs/common';
import { UsuarioEntity } from '../database/entities';
import { Seccion } from '../common/interfaces';

export type ConPermisos = Pick<UsuarioEntity, 'rol' | 'seccion'>;

export const esAdminGeneral = ({ rol }: ConPermisos): boolean =>
  rol === 'Administrador general';

export const puedeVer = (usuario: ConPermisos, seccion: Seccion): boolean =>
  esAdminGeneral(usuario) || usuario.seccion === seccion;

export const puedeEditar = (usuario: ConPermisos, seccion: Seccion): boolean =>
  esAdminGeneral(usuario) ||
  (usuario.rol === 'Administrador de sección' && usuario.seccion === seccion);

export function exigirVer(usuario: ConPermisos, seccion: Seccion): void {
  if (!puedeVer(usuario, seccion)) {
    throw new ForbiddenException('No tienes acceso a esta sección.');
  }
}

export function exigirEditar(usuario: ConPermisos, seccion: Seccion): void {
  if (!puedeEditar(usuario, seccion)) {
    throw new ForbiddenException('No tienes permiso para hacer cambios aquí.');
  }
}

/** Los ids de los tableros de renting empiezan por «r». Vale también si el tablero ya no existe. */
export const seccionDeTablero = (
  tableroId = '',
): Exclude<Seccion, 'garantias'> =>
  tableroId.startsWith('r') ? 'renting' : 'carroceria';

/** A quién se pueden poner tareas: cada uno a sí mismo; el administrador general, a cualquiera; el de sección, a los de la suya. */
export const puedeAsignarA = (
  usuario: UsuarioEntity,
  destino: Pick<UsuarioEntity, 'id' | 'rol' | 'seccion'>,
) =>
  destino.id === usuario.id ||
  esAdminGeneral(usuario) ||
  (!!destino.seccion && puedeEditar(usuario, destino.seccion));
