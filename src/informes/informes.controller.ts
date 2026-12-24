import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { InformesService, ModuloFiltro } from './informes.service';
import { FiltrosInformeDto } from './filtros-informe.dto';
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
  getResumen(
    @CurrentUser() usuario: UsuarioEntity,
    @Query('modulo') modulo?: ModuloFiltro,
  ) {
    return this.informesService.getResumen(usuario, modulo || 'todos');
  }

  @Get('tiempos')
  getTiempos(
    @CurrentUser() usuario: UsuarioEntity,
    @Query('modulo') modulo?: ModuloFiltro,
  ) {
    return this.informesService.getTiempos(usuario, modulo || 'todos');
  }

  /** Cuánto ha estado cada tarjeta de Renting en cada columna. */
  @Get('renting/columnas')
  @Roles('Administrador general', 'Administrador de sección')
  getTiemposPorColumna(
    @CurrentUser() usuario: UsuarioEntity,
    @Query() filtros: FiltrosInformeDto,
  ) {
    exigirEditar(usuario, 'renting');
    return this.estanciasService.paraInforme('renting', filtros);
  }

  /** Totales de las completadas de las secciones del usuario. */
  @Get('completadas')
  @Roles('Administrador general', 'Administrador de sección')
  getCompletadas(
    @CurrentUser() usuario: UsuarioEntity,
    @Query() filtros: FiltrosInformeDto,
  ) {
    return this.informesService.getCompletadas(usuario, filtros);
  }

  @Get('incidencias')
  getIncidencias(
    @CurrentUser() usuario: UsuarioEntity,
    @Query('modulo') modulo?: ModuloFiltro,
  ) {
    return this.informesService.getIncidencias(usuario, modulo || 'todos');
  }
}
