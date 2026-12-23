import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ComentarioEntity } from '../database/entities';
import { NotificacionesModule } from '../notificaciones/notificaciones.module';
import { UsuariosModule } from '../usuarios/usuarios.module';
import { ComentariosService } from './comentarios.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([ComentarioEntity]),
    NotificacionesModule,
    UsuariosModule,
  ],
  providers: [ComentariosService],
  exports: [ComentariosService],
})
export class ComentariosModule {}
