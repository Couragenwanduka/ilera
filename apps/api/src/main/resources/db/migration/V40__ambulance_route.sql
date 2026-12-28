-- The road route from the pickup to where the van is going, as Google worked it out,
-- with what it was worked out from. Worked out again when either end changes.
ALTER TABLE ambulance_job ADD COLUMN route_meters  integer CHECK (route_meters >= 0);
ALTER TABLE ambulance_job ADD COLUMN route_seconds integer CHECK (route_seconds >= 0);
ALTER TABLE ambulance_job ADD COLUMN route_from    varchar(200);
ALTER TABLE ambulance_job ADD COLUMN route_to      varchar(200);
ALTER TABLE ambulance_job ADD COLUMN route_at      timestamptz;
