-- F06: cancelamento irreversível de evento
ALTER TABLE events ADD COLUMN cancelled_at timestamptz;
ALTER TABLE events ADD CONSTRAINT events_cancel_only_published CHECK (cancelled_at IS NULL OR status = 'published');
