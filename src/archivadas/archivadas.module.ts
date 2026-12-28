import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ArchivadasController } from './archivadas.controller';
import { ArchivadasService } from './archivadas.service';
import { TablerosModule } from '../tableros/tableros.module';
import { TarjetasModule } from '../tarjetas/tarjetas.module';
import { TramitacionesModule } from '../tramitaciones/tramitaciones.module';
import { TarjetaEntity, TableroEntity, ColumnaEntity } from '../database/entities';

@Module({
  imports: [
    TypeOrmModule.forFeature([TarjetaEntity, TableroEntity, ColumnaEntity]),
    TablerosModule,
    TarjetasModule,
    TramitacionesModule,
  ],
  controllers: [ArchivadasController],
  providers: [ArchivadasService],
  exports: [ArchivadasService],
})
export class ArchivadasModule {}
