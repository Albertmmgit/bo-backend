import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TarjetaEntity } from '../database/entities';
import { GarantiasModule } from '../garantias/garantias.module';
import { NotificacionesModule } from '../notificaciones/notificaciones.module';
import { TablerosModule } from '../tableros/tableros.module';
import { UsuariosModule } from '../usuarios/usuarios.module';
import { AvisosPlazosService } from './avisos-plazos.service';
import { MiDiaController } from './mi-dia.controller';
import { MiDiaService } from './mi-dia.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([TarjetaEntity]),
    TablerosModule,
    GarantiasModule,
    NotificacionesModule,
    UsuariosModule,
  ],
  controllers: [MiDiaController],
  providers: [MiDiaService, AvisosPlazosService],
  exports: [MiDiaService],
})
export class MiDiaModule {}
