import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { GarantiasController } from './garantias.controller';
import { GarantiasService } from './garantias.service';
import { IncidenciasController } from './incidencias.controller';
import { IncidenciasService } from './incidencias.service';
import {
  ExpedienteGarantiaEntity,
  IncidenciaGarantiaEntity,
} from '../database/entities';
import { IncidenciasModule } from '../incidencias/incidencias.module';
import { ComentariosModule } from '../comentarios/comentarios.module';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      ExpedienteGarantiaEntity,
      IncidenciaGarantiaEntity,
    ]),
    ComentariosModule,
    IncidenciasModule,
  ],
  controllers: [GarantiasController, IncidenciasController],
  providers: [GarantiasService, IncidenciasService],
  exports: [GarantiasService, IncidenciasService],
})
export class GarantiasModule {}
