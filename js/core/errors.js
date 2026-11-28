/**
 * Error con un mensaje pensado para mostrarse directamente al usuario.
 * Cualquier otro error se considera inesperado y se registra en consola.
 */
export class UserError extends Error {
  constructor(message) {
    super(message);
    this.name = 'UserError';
    this.isUserFacing = true;
  }
}
