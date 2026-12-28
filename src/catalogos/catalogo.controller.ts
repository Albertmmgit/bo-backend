import {
  Body,
  Delete,
  Get,
  Param,
  ParseEnumPipe,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { SECCIONES, Seccion } from '../common/interfaces';
import { UsuarioEntity } from '../database/entities';
import { ActualizarElementoDto, CrearElementoDto } from './catalogo.dto';
import { CatalogoService } from './catalogo.service';

/** Rutas comunes de los catálogos de cada sección. */
@UseGuards(JwtAuthGuard)
export abstract class CatalogoController {
  protected abstract readonly catalogo: CatalogoService;

  @Get()
  listar(
    @Query('seccion', new ParseEnumPipe({ ...SECCIONES })) seccion: Seccion,
    @CurrentUser() usuario: UsuarioEntity,
  ) {
    return this.catalogo.listar(seccion, usuario);
  }

  @Post()
  crear(@Body() dto: CrearElementoDto, @CurrentUser() usuario: UsuarioEntity) {
    return this.catalogo.crear(dto, usuario);
  }

  @Put(':id')
  actualizar(
    @Param('id') id: string,
    @Body() { descripcion }: ActualizarElementoDto,
    @CurrentUser() usuario: UsuarioEntity,
  ) {
    return this.catalogo.actualizar(id, descripcion, usuario);
  }

  @Delete(':id')
  async eliminar(
    @Param('id') id: string,
    @CurrentUser() usuario: UsuarioEntity,
  ) {
    await this.catalogo.eliminar(id, usuario);
    return { success: true };
  }
}
