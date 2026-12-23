import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TareaEntity } from '../database/entities';
import { NotificacionesModule } from '../notificaciones/notificaciones.module';
import { UsuariosModule } from '../usuarios/usuarios.module';
import { RecordatoriosService } from './recordatorios.service';
import { TareasController } from './tareas.controller';
import { TareasService } from './tareas.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([TareaEntity]),
    NotificacionesModule,
    UsuariosModule,
  ],
  controllers: [TareasController],
  providers: [TareasService, RecordatoriosService],
  exports: [TareasService],
})
export class TareasModule {}
