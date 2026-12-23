import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { EstanciaEntity, HistorialTarjetaEntity } from '../database/entities';
import { NotificacionesModule } from '../notificaciones/notificaciones.module';
import { UsuariosModule } from '../usuarios/usuarios.module';
import { AsignacionService } from './asignacion.service';
import { EstanciasService } from './estancias.service';
import { HistorialService } from './historial.service';

/** Lo que comparten los tableros y sus automatizaciones. */
@Module({
  imports: [
    TypeOrmModule.forFeature([HistorialTarjetaEntity, EstanciaEntity]),
    NotificacionesModule,
    UsuariosModule,
  ],
  providers: [AsignacionService, HistorialService, EstanciasService],
  exports: [AsignacionService, HistorialService, EstanciasService],
})
export class TarjetasModule {}
