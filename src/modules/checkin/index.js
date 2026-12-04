import { registerManagementSection } from '../events/management-sections.js';
import { checkinRouter } from './routes.js';
import { checkinSection } from './views.js';

/** F05 — Check-in na página de gestão do evento (R10), com marcação atômica. */
export default {
  id: 'F05',
  register(app, { pool }) {
    registerManagementSection({ id: 'checkin', order: 10, render: checkinSection });
    app.use(checkinRouter(pool));
  },
};
