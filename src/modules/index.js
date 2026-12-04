// Registro de módulos (features do PRD), na ordem das waves.
import auth from './auth/index.js';
import events from './events/index.js';
import sales from './sales/index.js';
import checkin from './checkin/index.js';

export const modules = [auth, events, sales, checkin];
