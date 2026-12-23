import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Param,
  Body,
  UseGuards,
} from '@nestjs/common';
import { EtiquetaDto } from './etiqueta.dto';
import { EtiquetasService } from './etiquetas.service';
import { Roles } from '../auth/decorators/roles.decorator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RolesGuard } from '../auth/guards/roles.guard';

@Controller('etiquetas')
// El catálogo es común a todas las secciones: solo lo cambia el administrador general
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles('Administrador general')
export class EtiquetasController {
  constructor(private readonly etiquetasService: EtiquetasService) {}

  @Get()
  @Roles()
  findAll() {
    return this.etiquetasService.findAll();
  }

  @Post()
  create(@Body() etiqueta: EtiquetaDto) {
    return this.etiquetasService.create(etiqueta);
  }

  @Put(':id')
  update(@Param('id') id: string, @Body() etiqueta: EtiquetaDto) {
    return this.etiquetasService.update(id, etiqueta);
  }

  @Delete(':id')
  delete(@Param('id') id: string) {
    return this.etiquetasService.delete(id);
  }
}
