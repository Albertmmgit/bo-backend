import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { UsuarioEntity } from '../database/entities';
import { InformeDiarioDto } from './informe-diario.dto';
import { InformesDiariosService } from './informes-diarios.service';

@Controller('informes-diarios')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('Administrador general')
export class InformesDiariosController {
  constructor(private readonly informesService: InformesDiariosService) {}

  @Get()
  listar() {
    return this.informesService.listar();
  }

  @Post()
  crear(@Body() dto: InformeDiarioDto) {
    return this.informesService.crear(dto);
  }

  @Post('vista-previa/:usuarioId')
  @HttpCode(200)
  vistaPrevia(
    @Param('usuarioId') usuarioId: string,
    @Body() dto: InformeDiarioDto,
    @CurrentUser() usuario: UsuarioEntity,
  ) {
    return this.informesService.vistaPrevia(dto, usuarioId, usuario);
  }

  @Put(':id')
  actualizar(@Param('id') id: string, @Body() dto: InformeDiarioDto) {
    return this.informesService.actualizar(id, dto);
  }

  @Delete(':id')
  async eliminar(@Param('id') id: string) {
    await this.informesService.eliminar(id);
    return { success: true };
  }
}
