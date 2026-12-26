-- Phase 2, ops forecasts.
-- A booking the patient did not come to. The front desk marks it; checking the patient in
-- later (they came late) puts it back. These rows are what a missed-appointment model will
-- later learn from.
ALTER TABLE appointment DROP CONSTRAINT IF EXISTS appointment_status_check;
ALTER TABLE appointment ADD CONSTRAINT appointment_status_check
    CHECK (status IN ('PENDING', 'CONFIRMED', 'CANCELLED', 'COMPLETED', 'MISSED'));
ALTER TABLE appointment
    ADD COLUMN missed_by uuid,
    ADD COLUMN missed_at timestamptz,
    ADD CONSTRAINT appointment_missed_marked CHECK (status <> 'MISSED' OR (missed_by IS NOT NULL AND missed_at IS NOT NULL));

-- The doctor's guess at admission, used by the bed forecast. Optional.
ALTER TABLE admission ADD COLUMN expected_discharge date;

CREATE INDEX appointment_patient_status_idx ON appointment (patient_id, status, appointment_date);
CREATE INDEX stock_movement_reason_idx ON stock_movement (reason, done_at);
