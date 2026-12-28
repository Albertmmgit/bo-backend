import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TablerosController } from './tableros.controller';
import { TablerosService } from './tableros.service';
import { IncidenciasTarjetaController } from './incidencias-tarjeta.controller';
import { IncidenciasTarjetaService } from './incidencias-tarjeta.service';
import { AutomatizacionesModule } from '../automatizaciones/automatizaciones.module';
import { IncidenciasModule } from '../incidencias/incidencias.module';
import { TramitacionesModule } from '../tramitaciones/tramitaciones.module';
import { TarjetasModule } from '../tarjetas/tarjetas.module';
import { ComentariosModule } from '../comentarios/comentarios.module';
import {
  TableroEntity,
  ColumnaEntity,
  TarjetaEntity,
  IncidenciaTarjetaEntity,
} from '../database/entities';

@Module({
  imports: [
    TypeOrmModule.forFeature([
      TableroEntity,
      ColumnaEntity,
      TarjetaEntity,
      IncidenciaTarjetaEntity,
    ]),
    ComentariosModule,
    IncidenciasModule,
    TramitacionesModule,
    TarjetasModule,
    AutomatizacionesModule,
  ],
  controllers: [TablerosController, IncidenciasTarjetaController],
  providers: [TablerosService, IncidenciasTarjetaService],
  exports: [TablerosService, IncidenciasTarjetaService],
})
export class TablerosModule {}
