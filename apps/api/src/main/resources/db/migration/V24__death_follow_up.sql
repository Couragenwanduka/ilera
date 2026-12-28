-- The morning after a death, someone from the hospital calls the family. The call is recorded,
-- with a short note, so the desk can see it was done.
ALTER TABLE death_record
    ADD COLUMN family_call_due_at timestamptz,
    ADD COLUMN family_called_at   timestamptz,
    ADD COLUMN family_called_by   uuid,
    ADD COLUMN family_call_note   varchar(300),
    ADD CONSTRAINT death_family_called_together CHECK ((family_called_at IS NULL) = (family_called_by IS NULL));

-- Deaths already recorded: due the morning after they were signed.
UPDATE death_record
SET family_call_due_at = ((signed_at AT TIME ZONE 'Africa/Lagos')::date + 1 + time '09:00') AT TIME ZONE 'Africa/Lagos';
ALTER TABLE death_record ALTER COLUMN family_call_due_at SET NOT NULL;
