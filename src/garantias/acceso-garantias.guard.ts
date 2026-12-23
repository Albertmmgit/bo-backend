import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ACCESO_KEY, NivelAcceso } from '../auth/decorators/acceso.decorator';
import { exigirEditar, exigirVer } from '../auth/permisos';

/** Leer es para toda la sección; lo demás, para sus administradores salvo @Acceso('ver'). */
@Injectable()
export class AccesoGarantiasGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const { user, method } = context.switchToHttp().getRequest();
    const nivel =
      this.reflector.get<NivelAcceso | undefined>(
        ACCESO_KEY,
        context.getHandler(),
      ) ?? (method === 'GET' ? 'ver' : 'editar');
    (nivel === 'ver' ? exigirVer : exigirEditar)(user, 'garantias');
    return true;
  }
}
