import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { NotificacionEntity } from '../database/entities';
import { NotificacionesController } from './notificaciones.controller';
import { NotificacionesService } from './notificaciones.service';
import { EmailService } from './email.service';

@Module({
  imports: [TypeOrmModule.forFeature([NotificacionEntity])],
  controllers: [NotificacionesController],
  providers: [NotificacionesService, EmailService],
  exports: [NotificacionesService, EmailService],
})
export class NotificacionesModule {}
