import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { UsuarioEntity } from '../database/entities';
import { TareaDto, TareaHechaDto } from './tarea.dto';
import { TareasService } from './tareas.service';

/** Los permisos dependen de a quién se asigna cada tarea: los comprueba el servicio. */
@Controller('tareas')
@UseGuards(JwtAuthGuard)
export class TareasController {
  constructor(private readonly tareasService: TareasService) {}

  @Get()
  listar(
    @CurrentUser() usuario: UsuarioEntity,
    @Query('alcance') alcance?: string,
  ) {
    return this.tareasService.listar(usuario, alcance === 'equipo');
  }

  @Get('asignables')
  asignables(@CurrentUser() usuario: UsuarioEntity) {
    return this.tareasService.asignables(usuario);
  }

  @Post()
  crear(@Body() dto: TareaDto, @CurrentUser() usuario: UsuarioEntity) {
    return this.tareasService.crear(dto, usuario);
  }

  @Put(':id')
  actualizar(
    @Param('id') id: string,
    @Body() dto: TareaDto,
    @CurrentUser() usuario: UsuarioEntity,
  ) {
    return this.tareasService.actualizar(id, dto, usuario);
  }

  @Patch(':id/hecha')
  marcarHecha(
    @Param('id') id: string,
    @Body() { hecha }: TareaHechaDto,
    @CurrentUser() usuario: UsuarioEntity,
  ) {
    return this.tareasService.marcarHecha(id, hecha, usuario);
  }

  @Delete(':id')
  async eliminar(
    @Param('id') id: string,
    @CurrentUser() usuario: UsuarioEntity,
  ) {
    await this.tareasService.eliminar(id, usuario);
    return { success: true };
  }
}
