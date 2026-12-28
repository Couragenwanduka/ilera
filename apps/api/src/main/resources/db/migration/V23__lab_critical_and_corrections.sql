-- A critical value stays as an alert for the ordering doctor until they say they have seen it.
ALTER TABLE lab_result
    ADD COLUMN critical_seen_by uuid,
    ADD COLUMN critical_seen_at timestamptz,
    ADD CONSTRAINT lab_result_critical_seen_together CHECK ((critical_seen_by IS NULL) = (critical_seen_at IS NULL));

-- A sent result corrected by the lab. The old report is kept as it was, with the reason.
-- A correction to a signed result takes the sign-off back: the patient no longer sees it until it is signed again.
CREATE TABLE lab_result_correction (
    id                  uuid          PRIMARY KEY,
    result_id           uuid          NOT NULL REFERENCES lab_result (id),
    reason              varchar(300)  NOT NULL CHECK (length(btrim(reason)) > 0),
    old_summary         varchar(1000),
    -- [{label, value, unit, range_text, flag}], in report order.
    old_values          jsonb         NOT NULL,
    was_signed_by       uuid,
    was_signed_at       timestamptz,
    was_patient_message text,
    corrected_by        uuid          NOT NULL,
    corrected_at        timestamptz   NOT NULL
);
CREATE INDEX lab_result_correction_result_idx ON lab_result_correction (result_id, corrected_at);
