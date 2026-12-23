import { Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { UsuarioEntity } from '../database/entities';
import { MiDiaService } from './mi-dia.service';

@Controller('mi-dia')
@UseGuards(JwtAuthGuard)
export class MiDiaController {
  constructor(private readonly miDiaService: MiDiaService) {}

  /** Con ?alcance=equipo, todo lo pendiente de las secciones que administra. */
  @Get()
  obtener(
    @CurrentUser() usuario: UsuarioEntity,
    @Query('alcance') alcance?: string,
  ) {
    return this.miDiaService.para(usuario, alcance === 'equipo');
  }

  /** Cualquiera de la sección indica que ya está resuelta en el DMS. */
  @Post('incidencias/:id/avisar-resuelta')
  async avisarResuelta(
    @Param('id') id: string,
    @CurrentUser() usuario: UsuarioEntity,
  ) {
    await this.miDiaService.avisarResuelta(id, usuario);
    return { success: true };
  }
}
