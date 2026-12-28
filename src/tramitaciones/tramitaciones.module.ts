import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FormaTramitacionEntity } from '../database/entities';
import { CatalogoTramitacionesController } from './tramitaciones.controller';
import { CatalogoTramitacionesService } from './tramitaciones.service';

@Module({
  imports: [TypeOrmModule.forFeature([FormaTramitacionEntity])],
  controllers: [CatalogoTramitacionesController],
  providers: [CatalogoTramitacionesService],
  exports: [CatalogoTramitacionesService],
})
export class TramitacionesModule {}
