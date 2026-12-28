import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Put,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AccesoGarantiasGuard } from './acceso-garantias.guard';
import { ImportarPwaDto, PwaDto } from './dto/pwa.dto';
import { PwaService } from './pwa.service';

@Controller('pwa-garantia')
@UseGuards(JwtAuthGuard, AccesoGarantiasGuard)
export class PwaController {
  constructor(private readonly pwaService: PwaService) {}

  @Get()
  findAll() {
    return this.pwaService.findAll();
  }

  @Post()
  crear(@Body() dto: PwaDto) {
    return this.pwaService.crear(dto);
  }

  @Post('importar')
  importar(@Body() { items }: ImportarPwaDto) {
    return this.pwaService.importar(items);
  }

  @Put(':id')
  actualizar(@Param('id') id: string, @Body() dto: PwaDto) {
    return this.pwaService.actualizar(id, dto);
  }

  @Delete(':id')
  eliminar(@Param('id') id: string) {
    return this.pwaService.eliminar(id);
  }
}
