import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { InformesService, ModuloFiltro } from './informes.service';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { exigirEditar } from '../auth/permisos';
import { UsuarioEntity } from '../database/entities';
import { EstanciasService } from '../tarjetas/estancias.service';
import { Roles } from '../auth/decorators/roles.decorator';
import { RolesGuard } from '../auth/guards/roles.guard';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@Controller('informes')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('Administrador general')
export class InformesController {
  constructor(
    private readonly informesService: InformesService,
    private readonly estanciasService: EstanciasService,
  ) {}

  @Get('resumen')
  getResumen(@Query('modulo') modulo?: ModuloFiltro) {
    return this.informesService.getResumen(modulo || 'todos');
  }

  @Get('tiempos')
  getTiempos(@Query('modulo') modulo?: ModuloFiltro) {
    return this.informesService.getTiempos(modulo || 'todos');
  }

  /** Cuánto ha estado cada tarjeta de Renting en cada columna. */
  @Get('renting/columnas')
  @Roles('Administrador general', 'Administrador de sección')
  getTiemposPorColumna(@CurrentUser() usuario: UsuarioEntity) {
    exigirEditar(usuario, 'renting');
    return this.estanciasService.paraInforme('renting');
  }

  @Get('incidencias')
  getIncidencias(@Query('modulo') modulo?: ModuloFiltro) {
    return this.informesService.getIncidencias(modulo || 'todos');
  }
}
