import { Injectable, OnApplicationBootstrap, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Like, Not, Repository } from 'typeorm';
import * as bcrypt from 'bcryptjs';
import {
  UsuarioEntity,
  TableroEntity,
  ColumnaEntity,
  TarjetaEntity,
  ComentarioEntity,
  EtiquetaEntity,
  ExpedienteGarantiaEntity,
  IncidenciaGarantiaEntity,
  IncidenciaTarjetaEntity,
} from './entities';
import { claveProvisional } from '../common/clave-provisional';
import { enDesarrollo, enPruebas } from '../common/entorno';
import { Seccion } from '../common/interfaces';
import { hoy, sumarDias } from '../common/fechas';
import { nuevoId } from '../common/nuevo-id';
import { TABLEROS_EJEMPLO } from './tableros-ejemplo';

@Injectable()
export class DatabaseSeederService implements OnApplicationBootstrap {
  private readonly logger = new Logger(DatabaseSeederService.name);
  private conEjemplos = enDesarrollo();

  constructor(
    @InjectRepository(UsuarioEntity)
    private readonly usuarioRepo: Repository<UsuarioEntity>,
    @InjectRepository(TableroEntity)
    private readonly tableroRepo: Repository<TableroEntity>,
    @InjectRepository(ColumnaEntity)
    private readonly columnaRepo: Repository<ColumnaEntity>,
    @InjectRepository(TarjetaEntity)
    private readonly tarjetaRepo: Repository<TarjetaEntity>,
    @InjectRepository(ComentarioEntity)
    private readonly comentarioRepo: Repository<ComentarioEntity>,
    @InjectRepository(EtiquetaEntity)
    private readonly etiquetaRepo: Repository<EtiquetaEntity>,
    @InjectRepository(ExpedienteGarantiaEntity)
    private readonly garantiaRepo: Repository<ExpedienteGarantiaEntity>,
    @InjectRepository(IncidenciaGarantiaEntity)
    private readonly incidenciaRepo: Repository<IncidenciaGarantiaEntity>,
    @InjectRepository(IncidenciaTarjetaEntity)
    private readonly incidenciaTarjetaRepo: Repository<IncidenciaTarjetaEntity>,
  ) {}

  async onApplicationBootstrap() {
    // En pruebas, solo si está vacía: nunca se mezclan ejemplos con datos que ya existan
    const estrenarPruebas =
      !enDesarrollo() && enPruebas() && !(await this.usuarioRepo.count());
    const clave = process.env.CLAVE_PRUEBAS ?? '';
    if (estrenarPruebas) {
      if (clave.length < 12) {
        throw new Error(
          'Indica CLAVE_PRUEBAS (12 caracteres como mínimo): la contraseña de los usuarios de prueba.',
        );
      }
      this.conEjemplos = true;
    }

    if (this.conEjemplos) {
      await this.seedUsuarios();
      await this.seedEtiquetas();
      await this.seedTableros();
    }
    await this.actualizarDatos();
    await this.prepararUsuarioDemo();
    if (estrenarPruebas) await this.prepararUsuariosDePrueba(clave);
    if (this.conEjemplos) {
      await this.seedArchivadas();
      await this.seedGarantias();
      await this.seedRegistroGarantias();
      await this.seedIncidenciasGarantias();
    }
    if (!enDesarrollo()) {
      await this.anularContrasenasPublicas();
      await this.prepararAdministrador();
    }
    await this.iniciarSeguimientoTarjetas();
  }

  private async seedUsuarios() {
    const count = await this.usuarioRepo.count();
    if (count > 0) return;

    this.logger.log('Seeding usuarios iniciales...');
    const hashed = bcrypt.hashSync('123456', 10);

    const usuarios: Partial<UsuarioEntity>[] = [
      {
        id: 'usr-1',
        nombre: 'Alberto Martínez',
        email: 'alberto@concesionario.com',
        password: hashed,
        rol: 'Administrador general',
        estado: 'Activo',
        avatarColor: '#1a73e8',
        ultimoAcceso: 'Hoy, 20:45',
        debeCambiarPassword: true,
      },
      {
        id: 'usr-2',
        nombre: 'Carlos Ruiz',
        email: 'carlos.ruiz@taller.com',
        password: hashed,
        rol: 'Administrador de sección',
        seccion: 'carroceria',
        estado: 'Activo',
        avatarColor: '#8e44ad',
        ultimoAcceso: 'Hoy, 18:30',
        debeCambiarPassword: true,
      },
      {
        id: 'usr-3',
        nombre: 'María López',
        email: 'maria.lopez@taller.com',
        password: hashed,
        rol: 'Usuario de sección',
        seccion: 'carroceria',
        estado: 'Activo',
        avatarColor: '#27ae60',
        ultimoAcceso: 'Ayer, 16:15',
        debeCambiarPassword: true,
      },
      {
        id: 'usr-4',
        nombre: 'José Fernández',
        email: 'jose.fernandez@taller.com',
        password: hashed,
        rol: 'Usuario de sección',
        seccion: 'carroceria',
        estado: 'Inactivo',
        avatarColor: '#e67e22',
        ultimoAcceso: '12/10/2026',
        debeCambiarPassword: true,
      },
      {
        id: 'usr-5',
        nombre: 'Laura Gómez',
        email: 'laura.gomez@renting.com',
        password: hashed,
        rol: 'Usuario de sección',
        seccion: 'renting',
        estado: 'Activo',
        avatarColor: '#e91e63',
        ultimoAcceso: 'Hoy, 19:10',
        debeCambiarPassword: true,
      },
    ];

    await this.usuarioRepo.save(usuarios);
  }

  /**
   * Administrador para hacer pruebas. Su contraseña es pública (la usa el botón de la página
   * de acceso), así que solo existe en desarrollo: en cualquier otro entorno se desactiva.
   */
  private async prepararUsuarioDemo() {
    const id = 'usr-demo';
    if (!enDesarrollo()) {
      await this.usuarioRepo.update(id, { estado: 'Inactivo' });
      return;
    }
    if (await this.usuarioRepo.existsBy({ id })) return;
    await this.usuarioRepo.insert({
      id,
      nombre: 'Usuario Demo',
      email: 'demo@concesionario.com',
      password: await bcrypt.hash('Demo-12345', 10),
      rol: 'Administrador general',
      estado: 'Activo',
      avatarColor: '#5f6368',
      debeCambiarPassword: false,
    });
  }

  /** Completa los usuarios de ejemplo para que haya uno de cada rol, todos con CLAVE_PRUEBAS. */
  private async prepararUsuariosDePrueba(clave: string) {
    const password = await bcrypt.hash(clave, 10);
    await this.usuarioRepo.update(
      { id: Not('') },
      { password, debeCambiarPassword: false },
    );
    const usuarios: Partial<UsuarioEntity>[] = [
      {
        id: 'usr-6',
        nombre: 'Marta Vidal',
        email: 'marta.vidal@renting.com',
        rol: 'Administrador de sección',
        seccion: 'renting',
        avatarColor: '#00897b',
      },
      {
        id: 'usr-7',
        nombre: 'Pablo Serra',
        email: 'pablo.serra@renting.com',
        rol: 'Usuario de sección',
        seccion: 'renting',
        tableroId: 'r2',
        avatarColor: '#3949ab',
      },
      {
        id: 'usr-8',
        nombre: 'Elena Ortiz',
        email: 'elena.ortiz@garantias.com',
        rol: 'Administrador de sección',
        seccion: 'garantias',
        avatarColor: '#6d4c41',
      },
    ];
    await this.usuarioRepo.insert(
      usuarios.map((usuario) => ({
        ...usuario,
        password,
        estado: 'Activo' as const,
        ultimoAcceso: 'Nunca',
        debeCambiarPassword: false,
      })),
    );
    this.logger.log('Versión de pruebas: datos y usuarios de ejemplo creados');
  }

  /**
   * Las contraseñas de ejemplo están en el código: quien la tuviera sin cambiar necesita una
   * nueva, por correo o de un administrador. No se pueden elegir, así que solo las conserva
   * quien aún no ha entrado y el usuario demo.
   */
  private async anularContrasenasPublicas() {
    const usuarios = await this.usuarioRepo.findBy([
      { debeCambiarPassword: true },
      { id: 'usr-demo' },
    ]);
    for (const { id, email, password, versionSesion } of usuarios) {
      if (
        !(await bcrypt.compare('123456', password)) &&
        !(await bcrypt.compare('Demo-12345', password))
      ) {
        continue;
      }
      await this.usuarioRepo.update(id, {
        password: await bcrypt.hash(claveProvisional(), 10),
        versionSesion: versionSesion + 1,
      });
      this.logger.warn(`${email} tenía una contraseña de ejemplo: ya no vale`);
    }
  }

  /**
   * Si ningún administrador ha entrado aún con contraseña propia (servidor nuevo), da acceso a la persona indicada en
   * ADMIN_EMAIL y ADMIN_PASSWORD. Tendrá que cambiar la contraseña al entrar.
   */
  private async prepararAdministrador() {
    const administradores = await this.usuarioRepo.findBy({
      rol: 'Administrador general',
      estado: 'Activo',
    });
    if (administradores.some((a) => !a.debeCambiarPassword)) return;

    const email = (process.env.ADMIN_EMAIL ?? '').toLowerCase().trim();
    const clave = process.env.ADMIN_PASSWORD ?? '';
    if (!email.includes('@') || clave.length < 12) {
      if (administradores.length) return;
      throw new Error(
        'No hay ningún administrador. Indica ADMIN_EMAIL y ADMIN_PASSWORD (12 caracteres como mínimo) y vuelve a arrancar.',
      );
    }
    const existente = await this.usuarioRepo.findOneBy({ email });
    await this.usuarioRepo.save({
      ...(existente ?? {
        id: nuevoId('usr-'),
        nombre: 'Administrador',
        email,
        avatarColor: '#1a73e8',
        ultimoAcceso: 'Nunca',
      }),
      password: await bcrypt.hash(clave, 10),
      rol: 'Administrador general',
      seccion: null,
      estado: 'Activo',
      debeCambiarPassword: true,
      versionSesion: (existente?.versionSesion ?? 0) + 1,
    });
    this.logger.log(`Administrador inicial preparado: ${email}`);
  }

  private async seedEtiquetas() {
    // Solo en la primera instalación: vaciar el catálogo después es decisión del usuario
    if (
      (await this.etiquetaRepo.count()) > 0 ||
      (await this.tableroRepo.count()) > 0
    ) {
      return;
    }

    this.logger.log('Seeding etiquetas...');
    const etiquetas = [
      { id: 'e1', texto: 'Urgente', color: '#e74c3c' },
      { id: 'e2', texto: 'BMW', color: '#2c3e50' },
      { id: 'e3', texto: 'Pintura', color: '#3498db' },
      { id: 'e4', texto: 'Chapa', color: '#8e44ad' },
      { id: 'e5', texto: 'Audi', color: '#1a5276' },
      { id: 'e6', texto: 'Mecánica', color: '#27ae60' },
      { id: 'e7', texto: 'Cristal', color: '#16a085' },
      { id: 'e8', texto: 'Eléctrico', color: '#f39c12' },
      { id: 're1', texto: 'Empresa', color: '#0284c7' },
      { id: 're2', texto: 'Flota', color: '#475569' },
      { id: 're3', texto: 'Particular', color: '#16a34a' },
      { id: 're9', texto: 'Híbrido', color: '#0d9488' },
    ];
    await this.etiquetaRepo.save(etiquetas);
  }

  private async seedTableros() {
    const count = await this.tableroRepo.count();
    if (count > 0) return;

    this.logger.log('Seeding tableros y tarjetas...');

    // 1. Tablero Carrocería: Reparaciones Activas
    const t1 = this.tableroRepo.create({
      id: '1',
      nombre: 'Reparaciones Activas',
      descripcion: 'Seguimiento de todas las reparaciones de carrocería en curso',
      color: '#e67e22',
      colorDark: '#ca6f1e',
      icono: '🔨',
      tipo: 'carroceria',
    });
    await this.tableroRepo.save(t1);

    const c1_1 = await this.columnaRepo.save({
      id: 'c1-1',
      nombre: 'Pendiente',
      color: '#e74c3c',
      orden: 0,
      tablero: t1,
    });

    const c1_2 = await this.columnaRepo.save({
      id: 'c1-2',
      nombre: 'En taller',
      color: '#f39c12',
      orden: 1,
      tablero: t1,
    });

    const c1_3 = await this.columnaRepo.save({
      id: 'c1-3',
      nombre: 'Pintura',
      color: '#3498db',
      orden: 2,
      tablero: t1,
    });

    const c1_4 = await this.columnaRepo.save({
      id: 'c1-4',
      nombre: 'Completado',
      color: '#27ae60',
      orden: 3,
      tablero: t1,
    });

    // Tarjeta 1
    const tar1 = await this.tarjetaRepo.save({
      id: 't1',
      titulo: 'Sustitución parachoques trasero',
      descripcion: 'BMW X5 · 1234-ABC',
      descripcionDetalle:
        'El vehículo BMW X5 (matrícula 1234-ABC) presenta daños severos en el parachoques trasero tras una colisión.',
      etiquetas: [
        { id: 'e1', texto: 'Urgente', color: '#e74c3c' },
        { id: 'e2', texto: 'BMW', color: '#2c3e50' },
      ],
      prioridad: 'alta',
      fechaCreacion: new Date('2026-10-20T09:30:00'),
      archivada: false,
      incidencia: 'Sin incidencia',
      columna: c1_1,
    });

    await this.comentarioRepo.save({
      id: 'cm1',
      autor: 'Carlos Ruiz',
      iniciales: 'CR',
      colorAvatar: '#8e44ad',
      texto: 'He contactado con el proveedor BMW. La pieza llegará el miércoles.',
      fecha: new Date('2026-10-21T10:15:00'),
      tarjeta: tar1,
    });

    // Tarjeta 2
    await this.tarjetaRepo.save({
      id: 't2',
      titulo: 'Pintura lateral derecho',
      descripcion: 'Seat León · 5678-DEF',
      descripcionDetalle:
        'Seat León (5678-DEF) con arañazo profundo en toda la parte lateral derecha.',
      etiquetas: [{ id: 'e3', texto: 'Pintura', color: '#3498db' }],
      prioridad: 'media',
      fechaCreacion: new Date('2026-10-21T11:00:00'),
      archivada: false,
      incidencia: 'Sin incidencia',
      columna: c1_1,
    });

    // Tarjeta 3
    await this.tarjetaRepo.save({
      id: 't3',
      titulo: 'Reparación aleta delantera',
      descripcion: 'Audi A4 · 9012-GHI',
      descripcionDetalle: 'Audi A4 con aleta delantera izquierda abollada tras golpe con bordillo.',
      etiquetas: [
        { id: 'e4', texto: 'Chapa', color: '#8e44ad' },
        { id: 'e5', texto: 'Audi', color: '#1a5276' },
      ],
      prioridad: 'media',
      fechaCreacion: new Date('2026-10-22T08:00:00'),
      archivada: false,
      incidencia: 'Sin incidencia',
      columna: c1_2,
    });

    // 2. Tablero Renting: Taller 1
    const tr1 = this.tableroRepo.create({
      id: 'r1',
      nombre: 'Taller 1',
      descripcion: 'Flujo de aprobación crediticia y formalización de contratos de renting',
      color: '#0284c7',
      colorDark: '#0369a1',
      icono: '📝',
      tipo: 'renting',
    });
    await this.tableroRepo.save(tr1);

    const rc1_1 = await this.columnaRepo.save({
      id: 'rcol-1',
      nombre: 'Pendiente solicitar autorización',
      color: '#64748b',
      orden: 0,
      tablero: tr1,
    });
    const rc1_2 = await this.columnaRepo.save({
      id: 'rcol-2',
      nombre: 'Autorización solicitada',
      color: '#f59e0b',
      orden: 1,
      tablero: tr1,
    });
    const rc1_3 = await this.columnaRepo.save({
      id: 'rcol-3',
      nombre: 'Autorizado',
      color: '#10b981',
      orden: 2,
      tablero: tr1,
    });
    const rc1_4 = await this.columnaRepo.save({
      id: 'rcol-4',
      nombre: 'Para facturar',
      color: '#6366f1',
      orden: 3,
      tablero: tr1,
    });

    await this.tarjetaRepo.save({
      id: 'rt1',
      titulo: 'Renting Flota 5x Peugeot 208',
      descripcion: 'Logística Exprés S.L. · 48 meses',
      descripcionDetalle: 'Solicitud de renting corporativo para 5 unidades de Peugeot 208.',
      etiquetas: [
        { id: 're1', texto: 'Empresa', color: '#0284c7' },
        { id: 're2', texto: 'Flota', color: '#475569' },
      ],
      prioridad: 'alta',
      fechaCreacion: new Date('2026-10-21T10:00:00'),
      archivada: false,
      incidencia: 'Sin incidencia',
      columna: rc1_1,
    });

    await this.tarjetaRepo.save({
      id: 'rt4',
      titulo: 'Cupra Formentor VZ 310',
      descripcion: 'Autónomo · Marc Soler · 48 meses',
      descripcionDetalle: 'Riesgo aprobado sin condiciones adicionales.',
      etiquetas: [{ id: 're6', texto: 'Firma Digital', color: '#10b981' }],
      prioridad: 'media',
      fechaCreacion: new Date('2026-10-18T12:00:00'),
      archivada: false,
      incidencia: 'Sin incidencia',
      columna: rc1_3,
    });
  }

  /**
   * Cambios que se aplican una sola vez a cada base de datos. La versión se guarda en ella,
   * así que un tablero de ejemplo eliminado no vuelve a aparecer.
   */
  private async actualizarDatos() {
    const [{ user_version }] = await this.usuarioRepo.query(
      'PRAGMA user_version',
    );
    if (user_version < 1) await this.actualizarRolesYTableros();
    if (user_version < 2) await this.ponerPlazosProvisionales();
    if (user_version < 3) await this.marcarTarjetasRevisadas();
    if (user_version < 4) await this.prepararEstanciasYPlantillas();
    if (user_version < 5) await this.exigirContrasenasPropias();
    if (user_version < 6) await this.crearCatalogoIncidencias();
    if (user_version < 7) await this.prepararTableroGeneral();
  }

  private async actualizarRolesYTableros() {
    // 1. Roles anteriores
    const roles = [
      ['Administrador', 'Administrador general', null],
      ['Gestor de Taller', 'Administrador de sección', 'carroceria'],
      ['Mecánico', 'Usuario de sección', 'carroceria'],
      ['Atención Cliente', 'Usuario de sección', 'renting'],
    ];
    for (const [anterior, rol, seccion] of roles) {
      await this.usuarioRepo.query(
        'UPDATE usuarios SET rol = ?, seccion = ? WHERE rol = ?',
        [rol, seccion, anterior],
      );
    }

    // 2. Tableros de ejemplo que hasta ahora solo existían en el front
    for (const { columnas, ...tablero } of this.conEjemplos
      ? TABLEROS_EJEMPLO
      : []) {
      if (await this.tableroRepo.existsBy({ id: tablero.id })) continue;
      await this.tableroRepo.save(tablero);
      for (const [orden, { tarjetas, ...columna }] of columnas.entries()) {
        await this.columnaRepo.save({ ...columna, orden, tablero });
        await this.tarjetaRepo.save(
          tarjetas.map((tarjeta, posicion) => ({
            ...tarjeta,
            fechaCreacion: new Date(tarjeta.fechaCreacion),
            orden: posicion,
            columna: { id: columna.id },
          })),
        );
      }
    }

    await this.usuarioRepo.query('PRAGMA user_version = 1');
    this.logger.log('Base de datos actualizada: roles por sección y tableros');
  }

  /**
   * Reparte fechas límite inventadas alrededor de hoy entre las tarjetas que ya existían.
   * Contadas desde su creación, todas estarían vencidas.
   */
  private async ponerPlazosProvisionales() {
    const DIAS = [-2, 0, 1, 3, 6, 10, 15];
    const tarjetas = await this.tarjetaRepo.find({
      where: { archivada: false, fechaLimite: IsNull() },
      order: { fechaCreacion: 'ASC', id: 'ASC' },
      loadEagerRelations: false,
    });
    for (const [i, { id }] of tarjetas.entries()) {
      await this.tarjetaRepo.update(id, {
        fechaLimite: sumarDias(hoy(), DIAS[i % DIAS.length]),
        fechaActividad: new Date(),
      });
    }

    await this.usuarioRepo.query('PRAGMA user_version = 2');
    this.logger.log('Base de datos actualizada: fechas límite provisionales');
  }

  /** Las automatizaciones no deben tratar como nuevas las tarjetas que ya existían. */
  private async marcarTarjetasRevisadas() {
    await this.usuarioRepo.query('UPDATE tarjetas SET reglasAplicadas = 1');
    await this.usuarioRepo.query('PRAGMA user_version = 3');
  }

  private async prepararEstanciasYPlantillas() {
    // De las tarjetas que ya existían no se sabe cuándo entraron en su columna
    await this.usuarioRepo.query(
      `INSERT INTO estancias (tarjetaId, tableroId, columnaId, columnaNombre, desde, completa)
       SELECT t.id, c.tableroId, c.id, c.nombre, strftime('%Y-%m-%d %H:%M:%f', 'now'), 0
       FROM tarjetas t JOIN columnas c ON c.id = t.columnaId
       WHERE t.archivada = 0`,
    );
    const plantillas = [
      ['Reclamar autorización', 'Falta la autorización de {matricula} ({titulo}). ¿Puedes reclamarla, por favor?'],
      ['Pedir fotos', 'Faltan las fotos de {matricula}. Súbelas al DMS y avisa aquí cuando estén.'],
      ['Preguntar por el estado', '¿Cómo va {titulo} ({matricula})? La fecha límite es el {fecha_limite}.'],
    ];
    for (const [i, [titulo, texto]] of plantillas.entries()) {
      await this.usuarioRepo.query(
        'INSERT OR IGNORE INTO plantillas_mensaje (id, titulo, texto) VALUES (?, ?, ?)',
        [`pla-${i + 1}`, titulo, texto],
      );
    }
    await this.usuarioRepo.query('PRAGMA user_version = 4');
  }

  /** Nadie debe seguir usando la contraseña de ejemplo, que era pública. */
  private async exigirContrasenasPropias() {
    for (const { id, password } of await this.usuarioRepo.find()) {
      if (await bcrypt.compare('123456', password)) {
        await this.usuarioRepo.update(id, { debeCambiarPassword: true });
      }
    }
    await this.usuarioRepo.query(
      'UPDATE usuarios SET tokenRecuperacion = NULL, expiracionRecuperacion = NULL',
    );
    await this.usuarioRepo.query('PRAGMA user_version = 5');
  }

  /** Las incidencias estaban escritas en el código: pasan a la base de datos, por sección. */
  private async crearCatalogoIncidencias() {
    const deTarjetas = [
      'Retraso de recambios',
      'Pintura defectuosa / Repintar',
      'Fallo mecánico imprevisto',
      'Documentación incompleta',
      'Discrepancia peritaje',
      'Problema de transporte / Logística',
    ];
    const secciones: Record<Seccion, string[]> = {
      renting: deTarjetas,
      carroceria: deTarjetas,
      garantias: [
        'NO ESPECIFICA CAMPAÑA',
        'NO ESTAN CARGADOS LOS MATERIALES',
        'OPERADOR NO FICHADO',
        'OTRA',
      ],
    };
    for (const [seccion, descripciones] of Object.entries(secciones)) {
      for (const [i, descripcion] of descripciones.entries()) {
        await this.usuarioRepo.query(
          'INSERT OR IGNORE INTO incidencias (id, descripcion, seccion) VALUES (?, ?, ?)',
          [`ti-${seccion}-${i + 1}`, descripcion, seccion],
        );
      }
    }
    await this.usuarioRepo.query('PRAGMA user_version = 6');
  }

  /**
   * El tablero «Backoffice» pasa a ser el general de renting: muestra las tarjetas de todos
   * los talleres, que comparten sus columnas. Las que tenía pasan al primer taller, igual
   * que los usuarios que ya había, para que nadie se quede sin acceso.
   */
  private async prepararTableroGeneral() {
    const tableros = await this.tableroRepo.find({
      where: { tipo: 'renting' },
      order: { id: 'ASC' },
      loadEagerRelations: false,
    });
    const general = await this.tableroRepo.save({
      ...(tableros.find((t) => t.id === 'r4') ?? {
        id: 'r-general',
        color: '#475569',
        colorDark: '#334155',
        icono: '📁',
        tipo: 'renting' as const,
      }),
      nombre: 'Tablero general',
      descripcion: 'Todas las tarjetas de todos los talleres',
      general: true,
    });
    const talleres = tableros.filter((t) => t.id !== general.id);

    // 1. Columnas comunes: las del general más las que solo tenga algún taller
    const columnasDe = (id: string) =>
      this.columnaRepo.find({
        where: { tablero: { id } },
        order: { orden: 'ASC' },
        loadEagerRelations: false,
      });
    const comunes = await columnasDe(general.id);
    const crear = async (nombre: string, color: string) => {
      const orden = comunes.length;
      const id = `${general.id}-comun-${orden + 1}`;
      comunes.push(
        await this.columnaRepo.save({ id, nombre, color, orden, tablero: general }),
      );
      return comunes[orden];
    };
    if (!comunes.length && !talleres.length) {
      await crear('Pendiente solicitar autorización', '#64748b');
      await crear('Autorización solicitada', '#f59e0b');
      await crear('Autorizado', '#10b981');
      await crear('Para facturar', '#6366f1');
    }
    const correspondencias = new Map<string, ColumnaEntity[]>();
    for (const taller of talleres) {
      const columnas = await columnasDe(taller.id);
      correspondencias.set(taller.id, columnas);
      for (const columna of columnas) {
        const comun =
          comunes.find(
            (c) =>
              c.nombre === columna.nombre &&
              !columnas.some((otra) => otra.comunId === c.id),
          ) ?? (await crear(columna.nombre, columna.color));
        columna.comunId = comun.id;
      }
    }
    for (const [orden, comun] of comunes.entries()) {
      await this.columnaRepo.update(comun.id, { orden });
      for (const taller of talleres) {
        const columnas = correspondencias.get(taller.id)!;
        const suya = columnas.find((c) => c.comunId === comun.id) ?? {
          id: `col-${taller.id}-${comun.id}`,
          comunId: comun.id,
          tablero: taller,
        };
        const { nombre, color } = comun;
        await this.columnaRepo.save({ ...suya, nombre, color, orden });
      }
    }

    // 2. Lo que había en el general y las personas, al primer taller
    const [primero] = talleres;
    if (primero) {
      const consultar = (sql: string, datos: string[]) =>
        this.tableroRepo.query(sql, datos);
      for (const tabla of ['tarjetas', 'estancias']) {
        await consultar(
          `UPDATE ${tabla} SET columnaId = (
             SELECT id FROM columnas WHERE tableroId = ? AND comunId = ${tabla}.columnaId
           ) WHERE columnaId IN (SELECT id FROM columnas WHERE tableroId = ?)`,
          [primero.id, general.id],
        );
      }
      for (const tabla of ['estancias', 'tareas']) {
        await consultar(
          `UPDATE ${tabla} SET tableroId = ? WHERE tableroId = ?`,
          [primero.id, general.id],
        );
      }
      for (const tabla of ['incidencias_tarjeta', 'notificaciones']) {
        await consultar(
          `UPDATE ${tabla} SET tableroId = ?, tableroNombre = ? WHERE tableroId = ?`,
          [primero.id, primero.nombre, general.id],
        );
      }
      await consultar(
        `UPDATE tarjetas SET origenTableroId = ?, origenTableroNombre = ?
         WHERE origenTableroId = ?`,
        [primero.id, primero.nombre, general.id],
      );
      await this.usuarioRepo.update(
        { rol: 'Usuario de sección', seccion: 'renting' },
        { tableroId: primero.id },
      );
    }

    await this.usuarioRepo.query('PRAGMA user_version = 7');
    this.logger.log('Base de datos actualizada: tablero general de renting');
  }

  private async seedArchivadas() {
    const count = await this.tarjetaRepo.count({ where: { archivada: true } });
    if (count > 0) return;

    this.logger.log('Seeding tarjetas archivadas...');

    const archivadas: Partial<TarjetaEntity>[] = [
      {
        id: 'arch-1',
        factura: 'FAC-2026-014',
        empresa: 'Particular',
        metodoTramitacion: 'Directo',
        titulo: 'Pulido de faros delanteros',
        descripcion: 'Seat Ibiza · 3311-HHJ',
        descripcionDetalle: 'Pulido y lacado de policarbonato con protección UV finalizada.',
        etiquetas: [{ id: 'e1', texto: 'Chapa', color: '#8e44ad' }],
        prioridad: 'baja',
        fechaCreacion: new Date('2026-10-12T09:00:00'),
        fechaArchivado: new Date('2026-10-14T17:30:00'),
        archivada: true,
        origenTableroId: '1',
        origenTableroNombre: 'Reparaciones Activas',
        origenColumnaNombre: 'Completado',
        incidencia: 'Sin incidencia',
      },
      {
        id: 'arch-2',
        factura: 'FAC-2026-018',
        empresa: 'Seguros Norte',
        metodoTramitacion: 'Compañía',
        titulo: 'Sustitución luna trasera térmica',
        descripcion: 'Volkswagen Polo · 7788-KKM',
        descripcionDetalle: 'Luna original montada y verificada conexión antivaho.',
        etiquetas: [{ id: 'e7', texto: 'Cristal', color: '#16a085' }],
        prioridad: 'media',
        fechaCreacion: new Date('2026-10-15T10:30:00'),
        fechaArchivado: new Date('2026-10-18T12:00:00'),
        archivada: true,
        origenTableroId: '1',
        origenTableroNombre: 'Reparaciones Activas',
        origenColumnaNombre: 'Completado',
        incidencia: 'Retraso de recambios',
      },
      {
        id: 'arch-3',
        factura: 'FAC-2026-015',
        empresa: 'Seguros Norte',
        metodoTramitacion: 'Peritación',
        titulo: 'Reparación lateral y barnizado',
        descripcion: 'BMW Serie 2 · 4455-LLK',
        descripcionDetalle: 'Pintura y barniz secado al horno.',
        etiquetas: [{ id: 'e3', texto: 'Pintura', color: '#3498db' }],
        prioridad: 'alta',
        fechaCreacion: new Date('2026-10-10T08:00:00'),
        fechaArchivado: new Date('2026-10-15T16:00:00'),
        archivada: true,
        origenTableroId: '1',
        origenTableroNombre: 'Reparaciones Activas',
        origenColumnaNombre: 'Completado',
        incidencia: 'Pintura defectuosa / Repintar',
      },
      {
        id: 'arch-4',
        factura: 'REN-2026-007',
        empresa: 'Mensajería Veloz S.L.',
        metodoTramitacion: 'Portal del renting',
        titulo: 'Contrato Renting 4x Furgonetas',
        descripcion: 'Mensajería Veloz S.L.',
        descripcionDetalle: 'Formalización de flota 4 unidades Peugeot Partner.',
        etiquetas: [{ id: 're1', texto: 'Empresa', color: '#0284c7' }],
        prioridad: 'media',
        fechaCreacion: new Date('2026-10-11T11:00:00'),
        fechaArchivado: new Date('2026-10-16T15:20:00'),
        archivada: true,
        origenTableroId: 'r1',
        origenTableroNombre: 'Taller 1',
        origenColumnaNombre: 'Para facturar',
        incidencia: 'Documentación incompleta',
      },
      {
        id: 'arch-5',
        empresa: 'Renting Express',
        metodoTramitacion: 'Portal del renting',
        titulo: 'Entrega Mercedes GLC 300e',
        descripcion: 'Transporte especial concesionario',
        descripcionDetalle: 'Vehículo entregado con acta firmada.',
        etiquetas: [{ id: 're9', texto: 'Híbrido', color: '#0d9488' }],
        prioridad: 'baja',
        fechaCreacion: new Date('2026-10-18T14:00:00'),
        fechaArchivado: new Date('2026-10-20T10:00:00'),
        archivada: true,
        origenTableroId: 'r2',
        origenTableroNombre: 'Taller 2',
        origenColumnaNombre: 'Para facturar',
        incidencia: 'Problema de transporte / Logística',
      },
    ];

    await this.tarjetaRepo.save(archivadas);
  }

  private async seedGarantias() {
    const count = await this.garantiaRepo.count();
    if (count > 0) return;

    this.logger.log('Seeding expedientes de garantías...');

    const garantias: Partial<ExpedienteGarantiaEntity>[] = [
      {
        expediente: 'GAR-2026-0041',
        matricula: '1234-KBC',
        marcaModelo: 'Audi A3 Sportback',
        cliente: 'Carlos Ruiz Gómez',
        tipoAveria: 'Bomba de agua / Refrigeración',
        estado: 'En Revisión',
        costeEstimado: 485.5,
        fechaApertura: '2026-10-18',
        observaciones: 'Pérdida de líquido refrigerante en garantía oficial',
      },
      {
        expediente: 'GAR-2026-0042',
        matricula: '5678-LMN',
        marcaModelo: 'BMW Serie 1 118d',
        cliente: 'María Torres Vega',
        tipoAveria: 'Válvula EGR / Fallo motor',
        estado: 'Aprobada',
        costeEstimado: 720.0,
        fechaApertura: '2026-10-19',
        observaciones: 'Aprobado por perito de la marca sin coste para cliente',
      },
      {
        expediente: 'GAR-2026-0043',
        matricula: '9012-PQR',
        marcaModelo: 'Volkswagen Golf VIII',
        cliente: 'David Navarro Sanz',
        tipoAveria: 'Pantalla infoentretenimiento reinicios',
        estado: 'Pendiente Piezas',
        costeEstimado: 1250.0,
        fechaApertura: '2026-10-20',
        observaciones: 'Módulo MIB3 pedido a fábrica',
      },
      {
        expediente: 'GAR-2026-0044',
        matricula: '3456-JZX',
        marcaModelo: 'Peugeot 3008 GT',
        cliente: 'Empresa Renting Express S.L.',
        tipoAveria: 'Compresor aire acondicionado',
        estado: 'En Revisión',
        costeEstimado: 640.2,
        fechaApertura: '2026-10-21',
        observaciones: 'Pendiente de diagnosis con manómetros',
      },
      {
        expediente: 'GAR-2026-0045',
        matricula: '7890-TRS',
        marcaModelo: 'Toyota RAV4 Hybrid',
        cliente: 'Ana Belén Morales',
        tipoAveria: 'Sensor batería tracción HV',
        estado: 'Aprobada',
        costeEstimado: 310.0,
        fechaApertura: '2026-10-21',
        observaciones: 'Campaña técnica oficial incluida',
      },
      {
        expediente: 'GAR-2026-0046',
        matricula: '2468-VBN',
        marcaModelo: 'Seat León 1.5 eTSI',
        cliente: 'Lucas Romero Peña',
        tipoAveria: 'Ruido pastillas / Discos delanteros',
        estado: 'Rechazada',
        costeEstimado: 210.0,
        fechaApertura: '2026-10-22',
        observaciones: 'Desgaste por uso normal, no cubierto por garantía',
      },
      {
        expediente: 'GAR-2026-0047',
        matricula: '1357-CDF',
        marcaModelo: 'Ford Kuga PHEV',
        cliente: 'Sonia Gutiérrez',
        tipoAveria: 'Cargador embarcado OBC',
        estado: 'En Revisión',
        costeEstimado: 1850.0,
        fechaApertura: '2026-10-22',
        observaciones: 'Fallo al conectar toma tipo 2 Mennekes',
      },
      {
        expediente: 'GAR-2026-0048',
        matricula: '8910-KLP',
        marcaModelo: 'Mercedes-Benz CLA 200',
        cliente: 'Javier Domínguez',
        tipoAveria: 'Cámara marcha atrás sin imagen',
        estado: 'Completada',
        costeEstimado: 380.0,
        fechaApertura: '2026-10-15',
        observaciones: 'Cableado sustituido y calibrada',
      },
      {
        expediente: 'GAR-2026-0049',
        matricula: '4567-XYZ',
        marcaModelo: 'Hyundai Tucson 1.6 CRDi',
        cliente: 'Inversiones Norte S.A.',
        tipoAveria: 'Inyector AdBlue cristalizado',
        estado: 'Pendiente Piezas',
        costeEstimado: 530.0,
        fechaApertura: '2026-10-23',
        observaciones: 'Pieza en tránsito',
      },
      {
        expediente: 'GAR-2026-0050',
        matricula: '6789-QWE',
        marcaModelo: 'Cupra León VZ',
        cliente: 'Roberto Méndez',
        tipoAveria: 'Amortiguador DCC derecho con fuga',
        estado: 'Aprobada',
        costeEstimado: 890.0,
        fechaApertura: '2026-10-23',
        observaciones: 'Sustitución en pareja autorizada por marca',
      },
    ];

    await this.garantiaRepo.save(garantias);
  }

  /** Expedientes ya tratados que antes estaban escritos en el código del front. */
  private async seedRegistroGarantias() {
    const existe = await this.garantiaRepo.existsBy({
      expediente: Like('REG-2026-%'),
    });
    if (existe) return;

    this.logger.log('Seeding registro de garantías...');
    const registros: Partial<ExpedienteGarantiaEntity>[] = [
      {
        expediente: 'REG-2026-0001',
        fechaApertura: '2026-09-07',
        fechaEntrega: '2026-09-14',
        taller: '510',
        matricula: '7390447',
        refOE: '27180622',
        numeroCaso: 'W',
        refGW: 'W',
        tipoAveria: 'El cliente comenta que el motor de los limpiaparabrisas Active Multi-Limpiaparabrisas no funciona correctamente',
        fechaReparacion: '2026-09-14',
        estado: 'Aprobada',
        estadoProceso: 'PROCESADO',
        faltasFotos: 'FALTAS FOTOS O VIDEOS DE LA REPARACIÓN (SIN)',
        estadoEnvio: 'ENVIADO',
      },
      {
        expediente: 'REG-2026-0002',
        fechaApertura: '2026-09-08',
        fechaEntrega: '2026-09-15',
        taller: '501',
        matricula: '7390447',
        refOE: '27232022',
        numeroCaso: 'W',
        refGW: 'W',
        tipoAveria: 'Algo del Temperamento no sé cuál es el motor que lleva el coche',
        fechaReparacion: '2026-09-15',
        estado: 'Aprobada',
        estadoProceso: 'PROCESADO',
        faltasFotos: 'FALTAS FOTOS O VIDEOS DE LA REPARACIÓN (SIN)',
        estadoEnvio: 'ENVIADO',
      },
      {
        expediente: 'REG-2026-0003',
        fechaApertura: '2026-09-09',
        fechaEntrega: '2026-09-16',
        taller: 'B01',
        matricula: '8260451',
        refOE: '12300001',
        numeroCaso: 'W',
        refGW: 'W',
        tipoAveria: 'Tinteo de agua que sale por debajo del motor cuando para a confiar',
        fechaReparacion: '2026-09-16',
        estado: 'Aprobada',
        estadoProceso: 'PROCESADO',
        faltasFotos: 'FALTAS FOTOS O VIDEOS DE LA REPARACIÓN (SIN)',
        estadoEnvio: 'ENVIADO',
      },
      {
        expediente: 'REG-2026-0004',
        fechaApertura: '2026-09-09',
        fechaEntrega: '2026-09-23',
        taller: '510',
        matricula: '3200061',
        refOE: '12300001',
        refGW: 'W',
        tipoAveria: 'Cloma conectado alla por no sabe por confiar',
        estado: 'En Revisión',
        estadoProceso: 'PENDIENTE',
        faltasFotos: 'FALTAS FOTOS O VIDEOS DE LA REPARACIÓN (SIN)',
        motivo: 'FORMULA PLAN PARA HACER PLAN',
        estadoEnvio: 'ENVIADO',
      },
      {
        expediente: 'REG-2026-0005',
        fechaApertura: '2026-09-09',
        fechaEntrega: '2026-09-23',
        taller: '501',
        matricula: '8090581',
        refOE: '23750761',
        refGW: 'W',
        tipoAveria: 'Vibración del motor de alta cuando hace clona',
        estado: 'Aprobada',
        estadoProceso: 'PROCESADO',
        estadoEnvio: 'ENVIADO',
      },
      {
        expediente: 'REG-2026-0006',
        fechaApertura: '2026-09-09',
        fechaEntrega: '2026-09-23',
        taller: '510',
        matricula: '8090581',
        refOE: '23750762',
        refGW: 'W',
        tipoAveria: 'VENTANA NO SE ABRE DE SU ENTRADA CON BARRA DE MANO',
        estado: 'Aprobada',
        estadoProceso: 'PROCESADO',
        motivo: 'LANZÓ Y HORAS DE LLAMADA',
        estadoEnvio: 'ENVIADO',
      },
      {
        expediente: 'REG-2026-0007',
        fechaApertura: '2026-09-09',
        fechaEntrega: '2026-09-23',
        taller: 'B01',
        matricula: '8090581',
        refOE: '23750763',
        refGW: 'W',
        tipoAveria: 'El cliente dice que tiene una vibración al parar el coche',
        estado: 'Rechazada',
        estadoProceso: 'CERRADO',
        faltasFotos: 'FALTAS FOTOS O VIDEOS DE LA REPARACIÓN (SIN)',
        motivo: 'EL CÓDIGO DE DIAGNÓSTICOS: El código de diagnóstico seleccionado no fue suministrado por el comprador',
        observaciones: 'Se retira había un plazo del formulario. Fue retiro hacia otras cosas',
        estadoEnvio: 'ENVIADO',
      },
      {
        expediente: 'REG-2026-0008',
        fechaApertura: '2026-11-04',
        fechaEntrega: '2026-11-11',
        taller: '510',
        matricula: '9921KLP',
        refOE: '28990111',
        numeroCaso: 'W',
        refGW: 'W',
        tipoAveria: 'Sustitución e inversor de tracción eléctrica',
        fechaReparacion: '2026-11-11',
        estado: 'Aprobada',
        estadoProceso: 'PROCESADO',
        observaciones: 'Campaña completada',
        estadoEnvio: 'ENVIADO',
      },
      {
        expediente: 'REG-2026-0009',
        fechaApertura: '2026-11-08',
        fechaEntrega: '2026-11-14',
        taller: '501',
        matricula: '4451MNB',
        refOE: '29011244',
        refGW: 'W',
        tipoAveria: 'Calibración de cámara y sensor de frenada de emergencia',
        estado: 'En Revisión',
        estadoProceso: 'PENDIENTE',
        faltasFotos: 'FALTAS FOTOS O VIDEOS DE LA REPARACIÓN (SIN)',
        motivo: 'En espera de informe de taller',
        observaciones: 'Revisión en curso',
        estadoEnvio: 'ENVIADO',
      },
    ];
    await this.garantiaRepo.save(registros);
  }

  /** Incidencias que antes estaban escritas en el código del front. */
  private async seedIncidenciasGarantias() {
    if (await this.incidenciaRepo.count()) return;

    this.logger.log('Seeding incidencias de garantías...');
    const incidencias: Partial<IncidenciaGarantiaEntity>[] = [
      {
        id: 'inc-2026-0001',
        fecha: '2026-08-13',
        taller: '510',
        tipo: 'C',
        or: '27177251',
        incidencia: 'NO ESPECIFICA CAMPAÑA',
        comunicacion: 'SE ENVIO MAIL',
        list: true,
        fechaResolucion: '2026-09-02',
        estadoCampana: 'RESUELTA',
        estado: 'RESUELTA',
        observaciones: 'MODC18',
        tiempoDesdeNotificacion: 27,
        incidenciaComunicada: true,
        caducada: false,
      },
      {
        id: 'inc-2026-0002',
        fecha: '2026-08-17',
        taller: '501',
        tipo: 'C',
        or: '27121921',
        incidencia: 'NO ESTAN CARGADOS LOS MATERIALES',
        comunicacion: 'SE ENVIO MAIL',
        list: true,
        fechaResolucion: '2026-08-24',
        estadoCampana: 'RESUELTA',
        estado: 'RESUELTA',
        tiempoDesdeNotificacion: 7,
        incidenciaComunicada: true,
        caducada: false,
      },
      {
        id: 'inc-2026-0003',
        fecha: '2026-08-21',
        taller: '510',
        tipo: 'C',
        or: '26934343',
        incidencia: 'OPERADOR NO FICHADO',
        comunicacion: 'SE ENVIO MAIL',
        list: true,
        estadoCampana: 'ANULADA - CERRADA',
        estado: 'ANULADA - CERRADA',
        observaciones: 'anulada- cerrada',
        tiempoDesdeNotificacion: 0,
        incidenciaComunicada: true,
        caducada: false,
      },
      {
        id: 'inc-2026-0004',
        fecha: '2026-08-21',
        taller: '510',
        tipo: 'C',
        or: '26934344',
        incidencia: 'OPERADOR NO FICHADO',
        comunicacion: 'SE ENVIO MAIL',
        list: true,
        fechaResolucion: '2026-09-01',
        estadoCampana: 'RESUELTA',
        estado: 'RESUELTA',
        tiempoDesdeNotificacion: 11,
        incidenciaComunicada: true,
        caducada: false,
      },
      {
        id: 'inc-2026-0005',
        fecha: '2026-08-21',
        taller: '510',
        tipo: 'C',
        or: '26934345',
        incidencia: 'OPERADOR NO FICHADO',
        comunicacion: 'SE ENVIO MAIL',
        list: true,
        fechaResolucion: '2026-09-01',
        estadoCampana: 'RESUELTA',
        estado: 'RESUELTA',
        tiempoDesdeNotificacion: 11,
        incidenciaComunicada: true,
        caducada: false,
      },
      {
        id: 'inc-2026-0006',
        fecha: '2026-08-24',
        taller: '510',
        tipo: 'C',
        or: '27079801',
        incidencia: 'OPERADOR NO FICHADO',
        comunicacion: 'SE ENVIO MAIL',
        list: true,
        fechaResolucion: '2026-09-14',
        estadoCampana: 'RESUELTA',
        estado: 'RESUELTA',
        observaciones: 'MENSUS??',
        tiempoDesdeNotificacion: 21,
        incidenciaComunicada: true,
        caducada: false,
      },
      {
        id: 'inc-2026-0007',
        fecha: '2026-08-24',
        taller: '510',
        tipo: 'W',
        or: '26936131',
        incidencia: 'NO ESPECIFICA CAMPAÑA',
        comunicacion: 'SE ENVIO MAIL',
        list: true,
        estadoCampana: 'RESUELTA',
        ultimoFichaje: '2026-08-19',
        estado: 'RESUELTA',
        observaciones: 'NO RESUELTA/ La esta mirando Mensus 01/10 (Caducada 19/08)',
        tiempoDesdeNotificacion: 0,
        incidenciaComunicada: true,
        caducada: false,
      },
      {
        id: 'inc-2026-0008',
        fecha: '2026-08-31',
        taller: '510',
        tipo: 'C',
        or: '27236092',
        incidencia: 'OPERADOR NO FICHADO',
        comunicacion: 'SE ENVIO MAIL',
        list: true,
        fechaResolucion: '2026-10-01',
        estadoCampana: 'RESUELTA',
        ultimoFichaje: '2026-08-21',
        estado: 'RESUELTA',
        observaciones: 'NO RESUELTA',
        tiempoDesdeNotificacion: 31,
        incidenciaComunicada: true,
        caducada: true,
      },
      {
        id: 'inc-2026-0009',
        fecha: '2026-08-31',
        taller: '501',
        tipo: 'C',
        or: '27247491',
        incidencia: 'NO ESTAN CARGADOS LOS MATERIALES',
        comunicacion: 'SE ENVIO MAIL',
        list: true,
        fechaResolucion: '2026-09-04',
        estadoCampana: 'RESUELTA',
        estado: 'RESUELTA',
        tiempoDesdeNotificacion: 4,
        incidenciaComunicada: true,
        caducada: false,
      },
      {
        id: 'inc-2026-0010',
        fecha: '2026-09-08',
        taller: '501',
        tipo: 'C',
        or: '27289110',
        incidencia: 'OPERADOR NO FICHADO',
        comunicacion: 'SE ENVIO MAIL',
        list: true,
        fechaResolucion: '2026-09-15',
        estadoCampana: 'RESUELTA',
        ultimoFichaje: '2026-09-09',
        estado: 'RESUELTA',
        observaciones: 'Fichajes comprobados por jefe de taller',
        tiempoDesdeNotificacion: 7,
        incidenciaComunicada: true,
        caducada: false,
      },
      {
        id: 'inc-2026-0011',
        fecha: '2026-09-18',
        taller: 'B01',
        tipo: 'W',
        or: '27310502',
        incidencia: 'NO ESTAN CARGADOS LOS MATERIALES',
        comunicacion: 'SE ENVIO MAIL',
        list: true,
        fechaResolucion: '2026-09-25',
        estadoCampana: 'RESUELTA',
        estadoGarantiaMecanica: 'CONCILIADA',
        estado: 'RESUELTA',
        observaciones: 'Albarán cargado en DMS',
        tiempoDesdeNotificacion: 7,
        incidenciaComunicada: true,
        caducada: false,
      },
      {
        id: 'inc-2026-0012',
        fecha: '2026-10-05',
        taller: '510',
        tipo: 'C',
        or: '27394820',
        incidencia: 'OPERADOR NO FICHADO',
        comunicacion: 'SE ENVIO MAIL',
        list: true,
        estadoCampana: 'PENDIENTE',
        ultimoFichaje: '2026-10-02',
        estado: 'PENDIENTE',
        observaciones: 'Reclamado al asesor técnico',
        tiempoDesdeNotificacion: 19,
        incidenciaComunicada: true,
        caducada: true,
      },
      {
        id: 'inc-2026-0013',
        fecha: '2026-10-20',
        taller: '501',
        tipo: 'W',
        or: '27441905',
        incidencia: 'NO ESPECIFICA CAMPAÑA',
        comunicacion: 'SE ENVIO MAIL',
        list: true,
        fechaResolucion: '2026-10-28',
        estadoCampana: 'RESUELTA',
        estadoGarantiaMecanica: 'APROBADA',
        ultimoFichaje: '2026-10-22',
        estado: 'RESUELTA',
        observaciones: 'Campaña técnica 23K4 especificada',
        tiempoDesdeNotificacion: 8,
        incidenciaComunicada: true,
        caducada: false,
      },
      {
        id: 'inc-2026-0014',
        fecha: '2026-11-06',
        taller: 'B01',
        tipo: 'C',
        or: '27501982',
        incidencia: 'OPERADOR NO FICHADO',
        comunicacion: 'SE ENVIO MAIL',
        list: true,
        fechaResolucion: '2026-11-10',
        estadoCampana: 'RESUELTA',
        ultimoFichaje: '2026-11-07',
        estado: 'RESUELTA',
        observaciones: 'Horas y operario corregidos',
        tiempoDesdeNotificacion: 4,
        incidenciaComunicada: true,
        caducada: false,
      },
    ];
    await this.incidenciaRepo.save(incidencias);
  }

  /**
   * Primera vez que existe el seguimiento: abre un registro para cada tarjeta que ya tenía
   * incidencia. Las de tarjetas completadas se dan por resueltas al completarse.
   */
  private async iniciarSeguimientoTarjetas() {
    if (await this.incidenciaTarjetaRepo.count()) return;

    const tarjetas = await this.tarjetaRepo.find({
      where: { incidencia: Not('Sin incidencia') },
      relations: { columna: { tablero: true } },
    });
    const ahora = new Date();
    await this.incidenciaTarjetaRepo.save(
      tarjetas.map((t) => {
        const tablero = t.columna?.tablero;
        const tableroId = tablero?.id ?? t.origenTableroId ?? '';
        return {
          id: `it-${t.id}`,
          tarjetaId: t.id,
          tarjetaTitulo: t.titulo,
          tarjetaDescripcion: t.descripcion ?? '',
          tableroId,
          tableroNombre: tablero?.nombre ?? t.origenTableroNombre ?? '',
          tableroTipo:
            tablero?.tipo ??
            (tableroId.startsWith('r') ? 'renting' : 'carroceria'),
          incidencia: t.incidencia!,
          estado: t.archivada ? ('RESUELTA' as const) : ('PENDIENTE' as const),
          fechaDeteccion: t.archivada ? t.fechaCreacion : ahora,
          fechaResolucion: t.archivada ? (t.fechaArchivado ?? ahora) : null,
        };
      }),
    );
  }
}
