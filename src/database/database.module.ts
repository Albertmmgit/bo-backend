import 'dotenv/config';
import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { join } from 'path';
import {
  UsuarioEntity,
  TableroEntity,
  ColumnaEntity,
  TarjetaEntity,
  ComentarioEntity,
  EtiquetaEntity,
  ExpedienteGarantiaEntity,
  NotificacionEntity,
  IncidenciaGarantiaEntity,
  PwaGarantiaEntity,
  IncidenciaTarjetaEntity,
  TareaEntity,
  HistorialTarjetaEntity,
  AutomatizacionEntity,
  AutomatizacionAplicadaEntity,
  EstanciaEntity,
  PlantillaEntity,
  InformeDiarioEntity,
  InformeDiarioEnvioEntity,
  IncidenciaEntity,
  FormaTramitacionEntity,
} from './entities';
import { DatabaseSeederService } from './database-seeder.service';

const entities = [
  UsuarioEntity,
  TableroEntity,
  ColumnaEntity,
  TarjetaEntity,
  ComentarioEntity,
  EtiquetaEntity,
  ExpedienteGarantiaEntity,
  NotificacionEntity,
  IncidenciaGarantiaEntity,
  PwaGarantiaEntity,
  IncidenciaTarjetaEntity,
  TareaEntity,
  HistorialTarjetaEntity,
  AutomatizacionEntity,
  AutomatizacionAplicadaEntity,
  EstanciaEntity,
  PlantillaEntity,
  InformeDiarioEntity,
  InformeDiarioEnvioEntity,
  IncidenciaEntity,
  FormaTramitacionEntity,
];

@Module({
  imports: [
    TypeOrmModule.forRoot({
      type: 'sqlite',
      database:
        process.env.DATABASE_PATH || join(process.cwd(), 'database.sqlite'),
      entities,
      synchronize: true, // Crea y sincroniza automáticamente las tablas según las entidades
      logging: false,
    }),
    TypeOrmModule.forFeature(entities),
  ],
  providers: [DatabaseSeederService],
  exports: [TypeOrmModule, DatabaseSeederService],
})
export class DatabaseModule {}
