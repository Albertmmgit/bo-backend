import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ACCESO_KEY, NivelAcceso } from '../auth/decorators/acceso.decorator';
import {
  esAdminGeneral,
  exigirEditar,
  exigirEditarTarjetas,
  exigirVerTablero,
  seccionDeTablero,
} from '../auth/permisos';

/** Permisos sobre el tablero `:id`. Una ruta sin @Acceso queda para el administrador general. */
@Injectable()
export class AccesoTableroGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const nivel =
      this.reflector.get<NivelAcceso | undefined>(
        ACCESO_KEY,
        context.getHandler(),
      ) ?? 'total';
    const { user, params } = context.switchToHttp().getRequest();

    if (nivel === 'listado') return true;
    if (nivel === 'total') {
      if (esAdminGeneral(user)) return true;
      throw new ForbiddenException(
        'Solo el administrador general puede crear, modificar o eliminar tableros.',
      );
    }
    if (nivel === 'ver') exigirVerTablero(user, params.id);
    else if (nivel === 'tarjetas') exigirEditarTarjetas(user, params.id);
    else exigirEditar(user, seccionDeTablero(params.id));
    return true;
  }
}
