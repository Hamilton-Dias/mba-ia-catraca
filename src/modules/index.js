// Registro de módulos (features do PRD), na ordem das waves.
import auth from './auth/index.js';
import events from './events/index.js';
import sales from './sales/index.js';

export const modules = [auth, events, sales];
