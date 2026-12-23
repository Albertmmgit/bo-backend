import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  AutomatizacionAplicadaEntity,
  AutomatizacionEntity,
  ColumnaEntity,
  EtiquetaEntity,
  TableroEntity,
  TarjetaEntity,
} from '../database/entities';
import { IncidenciasModule } from '../incidencias/incidencias.module';
import { TareasModule } from '../tareas/tareas.module';
import { TarjetasModule } from '../tarjetas/tarjetas.module';
import { AutomatizacionesController } from './automatizaciones.controller';
import { AutomatizacionesService } from './automatizaciones.service';
import { MotorReglasService } from './motor-reglas.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      AutomatizacionEntity,
      AutomatizacionAplicadaEntity,
      TableroEntity,
      ColumnaEntity,
      EtiquetaEntity,
      TarjetaEntity,
    ]),
    IncidenciasModule,
    TarjetasModule,
    TareasModule,
  ],
  controllers: [AutomatizacionesController],
  providers: [AutomatizacionesService, MotorReglasService],
  exports: [MotorReglasService],
})
export class AutomatizacionesModule {}
