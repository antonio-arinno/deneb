export type AccessLevel = 'USER' | 'ADMIN';

export const ACCESS_LEVEL_LABELS: Readonly<Record<AccessLevel, string>> = {
  USER: 'Usuario',
  ADMIN: 'Administrador',
};

export const ACCESS_LEVEL_DESCRIPTIONS: Readonly<Record<AccessLevel, string>> = {
  USER: 'Acceso a las funciones habituales de la aplicación.',
  ADMIN: 'Acceso a las funciones habituales y a las funciones de administración de su empresa.',
};
