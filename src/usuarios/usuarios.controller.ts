import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Delete,
  Param,
  Body,
  NotFoundException,
  ParseEnumPipe,
  Query,
  UseGuards,
} from '@nestjs/common';
import { UsuariosService } from './usuarios.service';
import { ActualizarUsuarioDto, CrearUsuarioDto } from './usuario.dto';
import { SECCIONES, Seccion } from '../common/interfaces';
import { UsuarioEntity } from '../database/entities';
import { esDeTaller, exigirVer } from '../auth/permisos';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';
import { Roles } from '../auth/decorators/roles.decorator';

@Controller('usuarios')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('Administrador general')
export class UsuariosController {
  constructor(private readonly usuariosService: UsuariosService) {}

  @Get()
  async findAll() {
    return this.usuariosService.findAll();
  }

  // Lista reducida (sin email) para mencionar en comentarios: cualquier rol autenticado
  @Get('mencionables')
  @Roles()
  async findMencionables(
    @Query('seccion', new ParseEnumPipe(SECCIONES)) seccion: Seccion,
    @CurrentUser() usuario: UsuarioEntity,
    @Query('tableroId') tableroId?: string,
  ) {
    exigirVer(usuario, seccion);
    return this.usuariosService.findMencionables(
      seccion,
      esDeTaller(usuario) ? (usuario.tableroId ?? '') : tableroId,
    );
  }

  @Get(':id')
  async findById(@Param('id') id: string) {
    const usuario = await this.usuariosService.findById(id);
    if (!usuario) {
      throw new NotFoundException(`Usuario con ID ${id} no encontrado`);
    }
    return this.usuariosService.sanitize(usuario);
  }

  @Post()
  async create(@Body() body: CrearUsuarioDto) {
    return this.usuariosService.create(body);
  }

  @Put(':id')
  async update(@Param('id') id: string, @Body() body: ActualizarUsuarioDto) {
    return this.usuariosService.update(id, body);
  }

  @Patch(':id/toggle-estado')
  async toggleEstado(@Param('id') id: string) {
    const usuario = await this.usuariosService.findById(id);
    if (!usuario) {
      throw new NotFoundException(`Usuario con ID ${id} no encontrado`);
    }
    const nuevoEstado = usuario.estado === 'Activo' ? 'Inactivo' : 'Activo';
    return this.usuariosService.update(id, { estado: nuevoEstado });
  }

  @Post(':id/password-provisional')
  async renovarPassword(@Param('id') id: string) {
    return this.usuariosService.renovarPassword(id);
  }

  @Delete(':id')
  async delete(@Param('id') id: string) {
    return this.usuariosService.delete(id);
  }
}
