-- What a staff call is about: one patient, picked by someone in the call. An online visit is
-- always about its own patient and needs no pick.
ALTER TABLE call ADD COLUMN patient_id uuid REFERENCES patients (id);
ALTER TABLE call ADD COLUMN patient_set_by uuid;

-- Notes written during or after a call. Each save adds one; those marked for the record show
-- on the patient's record with the time and who wrote them. Nobody edits one.
CREATE TABLE call_note (
    id          uuid          PRIMARY KEY,
    call_id     uuid          NOT NULL REFERENCES call (id),
    patient_id  uuid          REFERENCES patients (id),
    body        varchar(2000) NOT NULL CHECK (length(btrim(body)) > 0),
    to_record   boolean       NOT NULL,
    written_by  uuid          NOT NULL,
    written_at  timestamptz   NOT NULL,
    CHECK (NOT to_record OR patient_id IS NOT NULL)
);
CREATE INDEX call_note_patient_idx ON call_note (patient_id, written_at) WHERE to_record;

CREATE FUNCTION call_note_append_only() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'call_note is append-only';
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER call_note_no_change BEFORE UPDATE OR DELETE ON call_note
    FOR EACH ROW EXECUTE FUNCTION call_note_append_only();

-- One part of the patient's record shown to the others in the call. Kept so it is known who
-- showed what to whom; it ends when the sharer stops or the call ends.
CREATE TABLE call_share (
    id          uuid         PRIMARY KEY,
    call_id     uuid         NOT NULL REFERENCES call (id),
    patient_id  uuid         NOT NULL REFERENCES patients (id),
    part        varchar(10)  NOT NULL CHECK (part IN ('ALLERGIES', 'MEDICINES', 'VITALS', 'RESULTS', 'STAYS')),
    shared_by   uuid         NOT NULL,
    shared_at   timestamptz  NOT NULL,
    stopped_at  timestamptz
);
CREATE UNIQUE INDEX call_share_one_open ON call_share (call_id) WHERE stopped_at IS NULL;
