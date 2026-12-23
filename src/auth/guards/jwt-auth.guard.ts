import {
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { PASSWORD_PROVISIONAL_KEY } from '../decorators/con-password-provisional.decorator';

@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  handleRequest(err: any, user: any, _info: any, context: ExecutionContext) {
    if (err || !user) {
      throw (
        err ||
        new UnauthorizedException(
          'Acceso no autorizado. Debe proporcionar un token Bearer válido en la cabecera Authorization.',
        )
      );
    }
    if (
      user.debeCambiarPassword &&
      !Reflect.getMetadata(PASSWORD_PROVISIONAL_KEY, context.getHandler())
    ) {
      throw new ForbiddenException(
        'Antes de continuar debes cambiar la contraseña provisional.',
      );
    }
    return user;
  }
}
