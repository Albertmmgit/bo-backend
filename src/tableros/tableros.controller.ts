import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Patch,
  Param,
  Body,
  Query,
  UseGuards,
} from '@nestjs/common';
import { TablerosService } from './tableros.service';
import {
  ActualizarColumnaDto,
  ActualizarTableroDto,
  ColumnaDto,
  CrearTableroDto,
  OrdenColumnasDto,
} from './dto/tablero.dto';
import { AccesoTableroGuard } from './acceso-tablero.guard';
import { Acceso } from '../auth/decorators/acceso.decorator';
import {
  esAdminGeneral,
  esDeTaller,
  exigirVer,
  puedeVerTablero,
} from '../auth/permisos';
import { Seccion } from '../common/interfaces';
import {
  ActualizarTarjetaDto,
  AsignarTarjetaDto,
  MoverTarjetaDto,
  TarjetaDto,
} from './dto/tarjeta.dto';
import { CrearComentarioDto } from '../comentarios/dto/crear-comentario.dto';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { UsuarioEntity } from '../database/entities';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@Controller('tableros')
@UseGuards(JwtAuthGuard, AccesoTableroGuard)
export class TablerosController {
  constructor(private readonly tablerosService: TablerosService) {}

  @Get()
  @Acceso('listado')
  findAll(
    @CurrentUser() usuario: UsuarioEntity,
    @Query('tipo') tipo?: Seccion,
  ) {
    return this.tablerosService.findAll(
      this.seccionVisible(usuario, tipo),
      esDeTaller(usuario) ? (usuario.tableroId ?? '') : undefined,
    );
  }

  @Get('buscar')
  @Acceso('listado')
  async search(
    @CurrentUser() usuario: UsuarioEntity,
    @Query('q') q: string,
    @Query('tipo') tipo?: Seccion,
  ) {
    const tarjetas = await this.tablerosService.search(
      q || '',
      this.seccionVisible(usuario, tipo),
    );
    return tarjetas.filter((t) => puedeVerTablero(usuario, t.origenTableroId));
  }

  @Get(':id')
  @Acceso('ver')
  findById(@Param('id') id: string) {
    return this.tablerosService.findById(id);
  }

  // Crear, modificar y eliminar tableros: solo el administrador general (sin @Acceso)
  @Post()
  create(@Body() tablero: CrearTableroDto) {
    return this.tablerosService.create(tablero);
  }

  @Put(':id')
  update(@Param('id') id: string, @Body() datos: ActualizarTableroDto) {
    return this.tablerosService.update(id, datos);
  }

  @Delete(':id')
  deleteTablero(@Param('id') id: string) {
    return this.tablerosService.delete(id);
  }

  // --- GESTIÓN DE COLUMNAS ---

  @Patch(':id/orden-columnas')
  @Acceso('editar')
  ordenarColumnas(@Param('id') id: string, @Body() body: OrdenColumnasDto) {
    return this.tablerosService.ordenarColumnas(id, body.columnas);
  }

  @Post(':id/columnas')
  @Acceso('editar')
  addColumn(@Param('id') id: string, @Body() columna: ColumnaDto) {
    return this.tablerosService.addColumn(id, columna);
  }

  @Put(':id/columnas/:columnaId')
  @Acceso('editar')
  updateColumn(
    @Param('id') id: string,
    @Param('columnaId') columnaId: string,
    @Body() datos: ActualizarColumnaDto,
  ) {
    return this.tablerosService.updateColumn(id, columnaId, datos);
  }

  @Delete(':id/columnas/:columnaId')
  @Acceso('editar')
  deleteColumn(
    @Param('id') id: string,
    @Param('columnaId') columnaId: string,
  ) {
    return this.tablerosService.deleteColumn(id, columnaId);
  }

  // --- GESTIÓN DE TARJETAS ---

  @Post(':id/columnas/:columnaId/tarjetas')
  @Acceso('tarjetas')
  addCard(
    @Param('id') id: string,
    @Param('columnaId') columnaId: string,
    @Body() tarjeta: TarjetaDto,
    @CurrentUser() usuario: UsuarioEntity,
  ) {
    return this.tablerosService.addCard(id, columnaId, tarjeta, usuario);
  }

  // Soporte para PUT con o sin columnaId
  @Put(':id/columnas/:columnaId/tarjetas/:tarjetaId')
  @Acceso('tarjetas')
  updateCardWithCol(
    @Param('id') id: string,
    @Param('tarjetaId') tarjetaId: string,
    @Body() tarjeta: ActualizarTarjetaDto,
    @CurrentUser() usuario: UsuarioEntity,
  ) {
    return this.tablerosService.updateCard(id, { ...tarjeta, id: tarjetaId }, usuario);
  }

  @Put(':id/tarjetas/:tarjetaId')
  @Acceso('tarjetas')
  updateCard(
    @Param('id') id: string,
    @Param('tarjetaId') tarjetaId: string,
    @Body() tarjeta: ActualizarTarjetaDto,
    @CurrentUser() usuario: UsuarioEntity,
  ) {
    return this.tablerosService.updateCard(id, { ...tarjeta, id: tarjetaId }, usuario);
  }

  // Soporte para DELETE con o sin columnaId
  @Delete(':id/columnas/:columnaId/tarjetas/:tarjetaId')
  @Acceso('editar')
  deleteCardWithCol(
    @Param('id') id: string,
    @Param('tarjetaId') tarjetaId: string,
  ) {
    return this.tablerosService.deleteCard(id, tarjetaId);
  }

  @Delete(':id/tarjetas/:tarjetaId')
  @Acceso('editar')
  deleteCard(
    @Param('id') id: string,
    @Param('tarjetaId') tarjetaId: string,
  ) {
    return this.tablerosService.deleteCard(id, tarjetaId);
  }

  // Mover tarjeta entre columnas
  @Post(':id/mover-tarjeta')
  @Acceso('tarjetas')
  moveCard(
    @Param('id') id: string,
    @Body() body: MoverTarjetaDto,
    @CurrentUser() usuario: UsuarioEntity,
  ) {
    return this.tablerosService.moveCard(
      id,
      body.tarjetaId,
      body.destinoColumnaId,
      usuario,
    );
  }

  // Elegir quién la lleva
  @Patch(':id/tarjetas/:tarjetaId/asignar')
  @Acceso('editar')
  asignar(
    @Param('id') id: string,
    @Param('tarjetaId') tarjetaId: string,
    @Body() { usuarioId }: AsignarTarjetaDto,
    @CurrentUser() usuario: UsuarioEntity,
  ) {
    return this.tablerosService.asignar(id, tarjetaId, usuarioId, usuario);
  }

  @Get(':id/tarjetas/:tarjetaId/historial')
  @Acceso('ver')
  historial(@Param('id') id: string, @Param('tarjetaId') tarjetaId: string) {
    return this.tablerosService.historial(id, tarjetaId);
  }

  // Añadir comentario a tarjeta
  @Post(':id/tarjetas/:tarjetaId/comentarios')
  @Acceso('ver')
  addComment(
    @Param('id') id: string,
    @Param('tarjetaId') tarjetaId: string,
    @Body() comentario: CrearComentarioDto,
    @CurrentUser() autor: UsuarioEntity,
  ) {
    return this.tablerosService.addComment(id, tarjetaId, comentario, autor);
  }

  /** Sin permiso general solo se ve la sección propia. */
  private seccionVisible(
    usuario: UsuarioEntity,
    pedida?: Seccion,
  ): Seccion | undefined {
    if (pedida) exigirVer(usuario, pedida);
    if (esAdminGeneral(usuario)) return pedida;
    return pedida ?? usuario.seccion ?? 'garantias';
  }
}
