import { Router } from 'express';
import { loadOwnedEventOr404, renderManagePage } from '../events/routes.js';
import { performCheckin } from './service.js';

export function checkinRouter(pool) {
  const r = Router();

  // /organizer/* já passa por requireOrganizer (F01); o evento é carregado filtrando pelo dono (R13).
  r.post('/organizer/events/:id/checkin', async (req, res) => {
    const owned = await loadOwnedEventOr404(pool, req, res);
    if (!owned) return;
    const { message } = await performCheckin(pool, owned.id, req.body?.code);
    // Resultado de negócio, não erro de protocolo: 200 em todas as mensagens.
    await renderManagePage(req, res, { pool, event: owned, flash: { checkin: message } });
  });

  return r;
}
