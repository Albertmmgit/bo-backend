import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PlantillaEntity } from '../database/entities';
import { PlantillasController } from './plantillas.controller';
import { PlantillasService } from './plantillas.service';

@Module({
  imports: [TypeOrmModule.forFeature([PlantillaEntity])],
  controllers: [PlantillasController],
  providers: [PlantillasService],
})
export class PlantillasModule {}
