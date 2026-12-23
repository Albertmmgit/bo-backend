import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { Acceso } from '../auth/decorators/acceso.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { UsuarioEntity } from '../database/entities';
import { AccesoTableroGuard } from '../tableros/acceso-tablero.guard';
import { ActivarDto, AutomatizacionDto } from './automatizacion.dto';
import { AutomatizacionesService } from './automatizaciones.service';

/** Reglas de un tablero: las gestionan los administradores de su sección. */
@Controller('tableros/:id/automatizaciones')
@UseGuards(JwtAuthGuard, AccesoTableroGuard)
export class AutomatizacionesController {
  constructor(private readonly reglasService: AutomatizacionesService) {}

  @Get()
  @Acceso('editar')
  listar(@Param('id') id: string) {
    return this.reglasService.listar(id);
  }

  @Post()
  @Acceso('editar')
  crear(
    @Param('id') id: string,
    @Body() dto: AutomatizacionDto,
    @CurrentUser() usuario: UsuarioEntity,
  ) {
    return this.reglasService.crear(id, dto, usuario);
  }

  @Put(':reglaId')
  @Acceso('editar')
  actualizar(
    @Param('id') id: string,
    @Param('reglaId') reglaId: string,
    @Body() dto: AutomatizacionDto,
    @CurrentUser() usuario: UsuarioEntity,
  ) {
    return this.reglasService.actualizar(id, reglaId, dto, usuario);
  }

  @Patch(':reglaId/activa')
  @Acceso('editar')
  activar(
    @Param('id') id: string,
    @Param('reglaId') reglaId: string,
    @Body() { activa }: ActivarDto,
  ) {
    return this.reglasService.activar(id, reglaId, activa);
  }

  @Delete(':reglaId')
  @Acceso('editar')
  async eliminar(@Param('id') id: string, @Param('reglaId') reglaId: string) {
    await this.reglasService.eliminar(id, reglaId);
    return { success: true };
  }
}
