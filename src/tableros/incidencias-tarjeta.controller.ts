import { Body, Controller, Get, Param, Patch, Query, UseGuards } from '@nestjs/common';
import { exigirEditar, puedeVerEn } from '../auth/permisos';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { UsuarioEntity } from '../database/entities';
import { CambiarEstadoIncidenciaDto } from './dto/incidencia-tarjeta.dto';
import { IncidenciasTarjetaService } from './incidencias-tarjeta.service';

@Controller('incidencias-tarjeta')
@UseGuards(JwtAuthGuard)
export class IncidenciasTarjetaController {
  constructor(private readonly incidenciasService: IncidenciasTarjetaService) {}

  @Get()
  async listar(
    @CurrentUser() usuario: UsuarioEntity,
    @Query('tipo') tipo?: 'carroceria' | 'renting',
  ) {
    const incidencias = await this.incidenciasService.listar(tipo);
    return incidencias.filter((i) => 
      puedeVerEn(usuario, i.tableroTipo, i.tableroId),
    );
  }

  @Patch(':id')
  async cambiarEstado(
    @Param('id') id: string,
    @Body() { estado }: CambiarEstadoIncidenciaDto,
    @CurrentUser() usuario: UsuarioEntity,
  ) {
    const { tableroTipo } = await this.incidenciasService.buscar(id);
    exigirEditar(usuario, tableroTipo);
    return this.incidenciasService.cambiarEstado(id, estado, usuario.nombre);
  }
}
