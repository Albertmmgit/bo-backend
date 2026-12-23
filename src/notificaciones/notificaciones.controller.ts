import { Controller, Get, Param, Patch, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { NotificacionesService } from './notificaciones.service';
import { EmailService } from './email.service';

@Controller('notificaciones')
@UseGuards(JwtAuthGuard)
export class NotificacionesController {
  constructor(
    private readonly notificacionesService: NotificacionesService,
    private readonly emailService: EmailService,
  ) {}

  @Get()
  listar(@CurrentUser() user: { id: string }) {
    return this.notificacionesService.listar(user.id);
  }

  @Get('config')
  config() {
    return { emailDisponible: this.emailService.disponible };
  }

  @Patch('leidas')
  marcarTodasLeidas(@CurrentUser() user: { id: string }) {
    return this.notificacionesService.marcarTodasLeidas(user.id);
  }

  @Patch(':id/leida')
  marcarLeida(@CurrentUser() user: { id: string }, @Param('id') id: string) {
    return this.notificacionesService.marcarLeida(user.id, id);
  }
}
