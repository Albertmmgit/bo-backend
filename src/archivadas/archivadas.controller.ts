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
import { MarcarPagoDto } from './marcar-pago.dto';
import { ArchivadasService } from './archivadas.service';
import { exigirEditar, puedeVer, seccionDeTablero } from '../auth/permisos';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { UsuarioEntity } from '../database/entities';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';

@Controller('archivadas')
@UseGuards(JwtAuthGuard)
export class ArchivadasController {
  constructor(private readonly archivadasService: ArchivadasService) {}

  @Get()
  async findAll(
    @CurrentUser() usuario: UsuarioEntity,
    @Query('tableroId') tableroId?: string,
  ) {
    const tarjetas = await this.archivadasService.findAll(tableroId);
    return tarjetas.filter((t) =>
      puedeVer(usuario, seccionDeTablero(t.origenTableroId)),
    );
  }

  @Post('archivar')
  archive(
    @Body() body: ArchivarDto,
    @CurrentUser() usuario: UsuarioEntity,
  ) {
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
