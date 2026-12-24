export const PRIORIDADES = ['alta', 'media', 'baja'] as const;
export type Prioridad = (typeof PRIORIDADES)[number];

/** Valor de las tarjetas que no tienen ninguna. */
export const SIN_INCIDENCIA = 'Sin incidencia';

export const DISPARADORES = [
  'entra_columna',
  'crear',
  'incidencia',
  'dias_en_columna',
  'plazo_vencido',
] as const;
export type Disparador = (typeof DISPARADORES)[number];

export const TIPOS_ACCION = [
  'poner_etiqueta',
  'quitar_etiqueta',
  'asignar',
  'quitar_responsable',
  'prioridad',
  'fecha_limite',
  'avisar',
  'crear_tarea',
] as const;
export type TipoAccion = (typeof TIPOS_ACCION)[number];

/** En lugar del id de una persona: quien lleve la tarjeta cuando se aplique la regla. */
export const RESPONSABLE = 'responsable';

export type AccionAutomatica =
  | { tipo: 'poner_etiqueta' | 'quitar_etiqueta'; etiquetaId: string }
  | { tipo: 'asignar'; usuarioId: string }
  | { tipo: 'quitar_responsable' }
  | { tipo: 'prioridad'; prioridad: Prioridad }
  | { tipo: 'fecha_limite'; dias: number }
  | { tipo: 'avisar'; usuarioId: string; texto: string }
  | { tipo: 'crear_tarea'; usuarioId: string; texto: string; dias: number };

export interface Etiqueta {
  id: string;
  texto: string;
  color: string;
}

export interface Mencion {
  id: string;
  nombre: string;
}

/** Quién ha indicado que la incidencia ya está resuelta en el DMS, y cuándo. */
export interface AvisoResuelta extends Mencion {
  /** Fecha y hora ISO. */
  fecha: string;
  /** Ids de las personas de backoffice a las que se avisó. */
  avisados: string[];
}

export interface Comentario {
  id: string;
  autor: string;
  iniciales: string;
  colorAvatar: string;
  texto: string;
  fecha: string | Date;
  menciones?: Mencion[] | null;
}

export interface UsuarioAsignado {
  id: string;
  nombre: string;
  iniciales: string;
  colorAvatar: string;
}

export interface Tarjeta {
  id: string;
  titulo: string;
  descripcion?: string;
  descripcionDetalle?: string;
  etiquetas: Etiqueta[];
  prioridad: Prioridad;
  comentarios: Comentario[];
  fechaCreacion: string | Date;
  /** AAAA-MM-DD. */
  fechaLimite?: string | null;
  archivada?: boolean;
  fechaArchivado?: string | Date;
  origenTableroId?: string;
  origenTableroNombre?: string;
  origenColumnaNombre?: string;
  incidencia?: string;
  asignadoA?: UsuarioAsignado | null;
  factura?: string;
  metodoTramitacion?: string;
  /** A quién se factura. */
  empresa?: string;
  fechaPago?: string | Date | null;
  pagadaPor?: string;
  /** Solo en el tablero general: el del taller donde está la tarjeta. */
  tableroId?: string;
  tableroNombre?: string;
}

export interface Columna {
  id: string;
  nombre: string;
  color: string;
  tarjetas: Tarjeta[];
}

export interface Tablero {
  id: string;
  nombre: string;
  descripcion: string;
  color: string;
  colorDark: string;
  icono: string;
  tipo?: 'carroceria' | 'renting';
  /** Reúne las tarjetas de los demás tableros de su sección. */
  general?: boolean;
  columnas: Columna[];
}

export const ESTADOS_ENVIO = ['PENDIENTE', 'ENVIADO', 'MANUAL'] as const;
export type EstadoEnvio = (typeof ESTADOS_ENVIO)[number];

export interface ExpedienteGarantia {
  expediente: string;
  matricula: string;
  marcaModelo: string;
  cliente: string;
  tipoAveria: string;
  estado: string;
  costeEstimado: number;
  fechaApertura: string;
  observaciones: string;
  fechaEntrega: string;
  fechaReparacion: string;
  taller: string;
  refOE: string;
  numeroCaso: string;
  refGW: string;
  estadoProceso: string;
  faltasFotos: string;
  motivo: string;
  estadoEnvio: EstadoEnvio;
  fechaEnvio?: Date | null;
}

export const ROLES = [
  'Administrador general',
  'Administrador de sección',
  'Usuario de sección',
] as const;
export type RolUsuario = (typeof ROLES)[number];

export const SECCIONES = ['renting', 'carroceria', 'garantias'] as const;
export type Seccion = (typeof SECCIONES)[number];

export interface Usuario {
  id: string;
  nombre: string;
  email: string;
  password?: string;
  rol: RolUsuario;
  /** Vacía en los administradores generales, que acceden a todas. */
  seccion?: Seccion | null;
  /** Taller de los usuarios de renting. */
  tableroId?: string | null;
  estado: 'Activo' | 'Inactivo';
  avatarColor: string;
  ultimoAcceso: string;
  debeCambiarPassword?: boolean;
  tokenRecuperacion?: string;
  expiracionRecuperacion?: Date;
}
