import {
  Body,
  Controller,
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
import { PlantillaDto } from './plantilla.dto';
import { PlantillasService } from './plantillas.service';

@Controller('plantillas')
@UseGuards(JwtAuthGuard)
export class PlantillasController {
  constructor(private readonly plantillasService: PlantillasService) {}

  @Get()
  listar(
    @Query('seccion', new ParseEnumPipe({ ...SECCIONES })) seccion: Seccion,
    @CurrentUser() usuario: UsuarioEntity,
  ) {
    return this.plantillasService.listar(seccion, usuario);
  }

  @Post()
  crear(@Body() dto: PlantillaDto, @CurrentUser() usuario: UsuarioEntity) {
    return this.plantillasService.crear(dto, usuario);
  }

  @Put(':id')
  actualizar(
    @Param('id') id: string,
    @Body() dto: PlantillaDto,
    @CurrentUser() usuario: UsuarioEntity,
  ) {
    return this.plantillasService.actualizar(id, dto, usuario);
  }

  @Delete(':id')
  async eliminar(
    @Param('id') id: string,
    @CurrentUser() usuario: UsuarioEntity,
  ) {
    await this.plantillasService.eliminar(id, usuario);
    return { success: true };
  }
}
