-- Ambulance fees: a base amount plus a rate per kilometre of road from the pickup to where
-- the van went. Finance sets both; with no row, no trip is charged. Fees are billed after the
-- trip and never hold a van back.
CREATE TABLE ambulance_price (
    id          boolean      PRIMARY KEY DEFAULT true CHECK (id),
    base_kobo   bigint       NOT NULL CHECK (base_kobo >= 0),
    per_km_kobo bigint       NOT NULL CHECK (per_km_kobo >= 0),
    updated_by  uuid         NOT NULL,
    updated_at  timestamptz  NOT NULL
);

ALTER TABLE charge DROP CONSTRAINT charge_kind_check;
ALTER TABLE charge ADD CONSTRAINT charge_kind_check
    CHECK (kind IN ('VISIT', 'LAB', 'MEDICINE', 'BED_NIGHT', 'THEATRE_HOUR', 'AMBULANCE'));

-- Where the job's fee stands. PENDING: to work out. CHARGED: on the bill. The others wait and
-- are tried again: no price set, no road distance, or the patient not yet on a record.
ALTER TABLE ambulance_job ADD COLUMN fee_state varchar(16)
    CHECK (fee_state IN ('PENDING', 'CHARGED', 'NO_PRICE', 'NO_DISTANCE', 'NO_PATIENT'));
ALTER TABLE ambulance_job ADD COLUMN fee_kobo bigint CHECK (fee_kobo >= 0);
ALTER TABLE ambulance_job ADD COLUMN fee_km   numeric(6, 1);
CREATE INDEX ambulance_job_fee_due ON ambulance_job (fee_state) WHERE fee_state <> 'CHARGED';
