import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { IncidenciaEntity } from '../database/entities';
import { CatalogoIncidenciasController } from './incidencias.controller';
import { CatalogoIncidenciasService } from './incidencias.service';

@Module({
  imports: [TypeOrmModule.forFeature([IncidenciaEntity])],
  controllers: [CatalogoIncidenciasController],
  providers: [CatalogoIncidenciasService],
  exports: [CatalogoIncidenciasService],
})
export class IncidenciasModule {}
