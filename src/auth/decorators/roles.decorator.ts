import { SetMetadata } from '@nestjs/common';
import { RolUsuario } from '../../common/interfaces';

export const ROLES_KEY = 'roles';
export const Roles = (...roles: RolUsuario[]) => SetMetadata(ROLES_KEY, roles);
