import {
  Controller,
  Get,
  Post,
  Put,
  Patch,
  Param,
  ParseArrayPipe,
  Body,
  Query,
  UseGuards,
} from '@nestjs/common';
import { GarantiasService } from './garantias.service';
import {
  ActualizarExpedienteDto,
  CambiarEstadoEnvioDto,
  CrearExpedienteDto,
  GuardarExpedienteDto,
  ImportarExpedientesDto,
} from './dto/garantias.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { AccesoGarantiasGuard } from './acceso-garantias.guard';

@Controller('garantias')
@UseGuards(JwtAuthGuard, AccesoGarantiasGuard)
export class GarantiasController {
  constructor(private readonly garantiasService: GarantiasService) {}

  @Get()
  findAll(@Query('estado') estado?: string) {
    return this.garantiasService.findAll(estado);
  }

  @Get(':expediente')
  findByExpediente(@Param('expediente') expediente: string) {
    return this.garantiasService.findByExpediente(expediente);
  }

  @Put()
  saveAll(
    @Body(new ParseArrayPipe({ items: GuardarExpedienteDto, whitelist: true }))
    items: GuardarExpedienteDto[],
  ) {
    return this.garantiasService.saveAll(items);
  }

  @Put(':expediente')
  update(
    @Param('expediente') expediente: string,
    @Body() item: ActualizarExpedienteDto,
  ) {
    return this.garantiasService.update(expediente, item);
  }

  @Post()
  create(@Body() item: CrearExpedienteDto) {
    return this.garantiasService.create(item);
  }

  // Carga de expedientes desde el Excel leído en el front
  @Post('importar')
  importar(@Body() body: ImportarExpedientesDto) {
    return this.garantiasService.importar(body.items);
  }

  // Los expedientes no se borran: al enviarlos o completarlos a mano cambia su estado de envío
  @Patch('estado-envio')
  cambiarEstadoEnvio(@Body() body: CambiarEstadoEnvioDto) {
    return this.garantiasService.cambiarEstadoEnvio(
      body.expedientes,
      body.estadoEnvio,
    );
  }
}
