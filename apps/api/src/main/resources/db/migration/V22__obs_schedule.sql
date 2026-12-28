-- How often a ward patient's obs are due, chosen by their doctor or nurse. Ìlera suggests no
-- frequency: it only works out when the next set is due from the last one.
ALTER TABLE admission
    ADD COLUMN obs_every_hours  smallint CHECK (obs_every_hours IN (1, 2, 4, 6, 8, 12, 24)),
    ADD COLUMN obs_every_set_by uuid,
    ADD COLUMN obs_every_set_at timestamptz,
    ADD CONSTRAINT admission_obs_every_together CHECK ((obs_every_hours IS NULL) = (obs_every_set_by IS NULL));
