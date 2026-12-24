import {
  Controller,
  Get,
  Post,
  Delete,
  Patch,
  Param,
  Body,
  Query,
  UseGuards,
} from '@nestjs/common';
import { ArchivarDto, RestaurarDto } from './archivar.dto';
import { FacturacionDto } from './facturacion.dto';
import { FiltrosCompletadasDto } from './filtros-completadas.dto';
import { MarcarPagoDto } from './marcar-pago.dto';
import { ArchivadasService } from './archivadas.service';
import {
  exigirEditar,
  exigirVerTablero,
  puedeVerTablero,
  seccionDeTablero,
} from '../auth/permisos';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { UsuarioEntity } from '../database/entities';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@Controller('archivadas')
@UseGuards(JwtAuthGuard)
export class ArchivadasController {
  constructor(private readonly archivadasService: ArchivadasService) {}

  /** Una página de las completadas que ve el usuario y cuántas cumplen los filtros. */
  @Get()
  listar(
    @CurrentUser() usuario: UsuarioEntity,
    @Query() filtros: FiltrosCompletadasDto,
  ) {
    return this.archivadasService.listar(usuario, filtros);
  }

  /** Totales del cobro y valores para los filtros. */
  @Get('resumen')
  resumen(@CurrentUser() usuario: UsuarioEntity) {
    return this.archivadasService.resumen(usuario);
  }

  /** Cuántas hay de un tablero. */
  @Get('total')
  async total(
    @CurrentUser() usuario: UsuarioEntity,
    @Query('tableroId') tableroId = '',
  ) {
    exigirVerTablero(usuario, tableroId);
    return { total: await this.archivadasService.total(usuario, tableroId) };
  }

  /** Empresas ya usadas en las tarjetas que ve el usuario, para no escribirlas de otra forma. */
  @Get('empresas')
  empresas(@CurrentUser() usuario: UsuarioEntity) {
    return this.archivadasService.empresas((tableroId) =>
      puedeVerTablero(usuario, tableroId),
    );
  }

  /** La tarjeta con todos sus comentarios. */
  @Get(':id')
  async findOne(
    @Param('id') id: string,
    @CurrentUser() usuario: UsuarioEntity,
  ) {
    const tarjeta = await this.archivadasService.findById(id);
    exigirVerTablero(usuario, tarjeta.origenTableroId ?? '');
    return tarjeta;
  }

  @Post('archivar')
  archive(@Body() body: ArchivarDto, @CurrentUser() usuario: UsuarioEntity) {
    exigirEditar(usuario, seccionDeTablero(body.tableroId));
    return this.archivadasService.archive(body.tableroId, body.tarjetaId);
  }

  @Post(':id/restaurar')
  async restore(
    @Param('id') id: string,
    @Body() body: RestaurarDto,
    @CurrentUser() usuario: UsuarioEntity,
  ) {
    await this.exigirEditarTarjeta(id, usuario);
    exigirEditar(usuario, seccionDeTablero(body.tableroId));
    return this.archivadasService.restore(id, body.tableroId);
  }

  @Patch(':id/pago')
  async marcarPago(
    @Param('id') id: string,
    @Body() { pagada }: MarcarPagoDto,
    @CurrentUser() usuario: UsuarioEntity,
  ) {
    await this.exigirEditarTarjeta(id, usuario);
    return this.archivadasService.marcarPago(id, pagada, usuario.nombre);
  }

  @Patch(':id/facturacion')
  async cambiarFacturacion(
    @Param('id') id: string,
    @Body() datos: FacturacionDto,
    @CurrentUser() usuario: UsuarioEntity,
  ) {
    await this.exigirEditarTarjeta(id, usuario);
    return this.archivadasService.cambiarFacturacion(id, datos, usuario.nombre);
  }

  @Delete(':id')
  async delete(@Param('id') id: string, @CurrentUser() usuario: UsuarioEntity) {
    await this.exigirEditarTarjeta(id, usuario);
    return this.archivadasService.delete(id);
  }

  private async exigirEditarTarjeta(id: string, usuario: UsuarioEntity) {
    const { origenTableroId } = await this.archivadasService.findById(id);
    exigirEditar(usuario, seccionDeTablero(origenTableroId));
  }
}
