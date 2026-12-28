import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GarantiasController } from './garantias.controller';
import { GarantiasService } from './garantias.service';
import { IncidenciasController } from './incidencias.controller';
import { IncidenciasService } from './incidencias.service';
import { PwaController } from './pwa.controller';
import { PwaService } from './pwa.service';
import {
  ExpedienteGarantiaEntity,
  IncidenciaGarantiaEntity,
  PwaGarantiaEntity,
} from '../database/entities';
import { IncidenciasModule } from '../incidencias/incidencias.module';
import { ComentariosModule } from '../comentarios/comentarios.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ExpedienteGarantiaEntity,
      IncidenciaGarantiaEntity,
      PwaGarantiaEntity,
    ]),
    ComentariosModule,
    IncidenciasModule,
  ],
  controllers: [GarantiasController, IncidenciasController, PwaController],
  providers: [GarantiasService, IncidenciasService, PwaService],
  exports: [GarantiasService, IncidenciasService],
})
export class GarantiasModule {}
