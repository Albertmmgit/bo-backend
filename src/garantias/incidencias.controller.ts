import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AccesoGarantiasGuard } from './acceso-garantias.guard';
import { Acceso } from '../auth/decorators/acceso.decorator';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { CrearComentarioDto } from '../comentarios/dto/crear-comentario.dto';
import { UsuarioEntity } from '../database/entities';
import {
  ActualizarIncidenciaDto,
  CrearIncidenciaDto,
  ImportarIncidenciasDto,
} from './dto/incidencias.dto';
import { IncidenciasService } from './incidencias.service';

@Controller('incidencias-garantia')
@UseGuards(JwtAuthGuard, AccesoGarantiasGuard)
export class IncidenciasController {
  constructor(private readonly incidenciasService: IncidenciasService) {}

  @Get()
  findAll() {
    return this.incidenciasService.findAll();
  }

  @Post()
  crear(@Body() dto: CrearIncidenciaDto) {
    return this.incidenciasService.crear(dto);
  }

  @Post('importar')
  importar(@Body() { items }: ImportarIncidenciasDto) {
    return this.incidenciasService.importar(items);
  }

  @Patch(':id')
  actualizar(@Param('id') id: string, @Body() dto: ActualizarIncidenciaDto) {
    return this.incidenciasService.actualizar(id, dto);
  }

  @Post(':id/comentarios')
  @Acceso('ver')
  comentar(
    @Param('id') id: string,
    @Body() dto: CrearComentarioDto,
    @CurrentUser() autor: UsuarioEntity,
  ) {
    return this.incidenciasService.comentar(id, dto, autor);
  }
}
