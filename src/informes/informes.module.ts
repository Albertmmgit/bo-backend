import { Module } from '@nestjs/common';
import { InformesController } from './informes.controller';
import { InformesService } from './informes.service';
import { TablerosModule } from '../tableros/tableros.module';
import { TarjetasModule } from '../tarjetas/tarjetas.module';
import { ArchivadasModule } from '../archivadas/archivadas.module';

@Module({
  imports: [TablerosModule, ArchivadasModule, TarjetasModule],
  controllers: [InformesController],
  providers: [InformesService],
  exports: [InformesService],
})
export class InformesModule {}
