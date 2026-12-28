-- HMOs and NHIA: the admin adds each scheme and, for each kind of service, the share of the
-- price it pays. Ìlera sets no shares itself. A patient on a scheme has their enrolee number
-- on file; each bill line then splits into what the patient pays (amount_kobo) and what the
-- scheme pays (hmo_kobo), which finance sends as a claim.
CREATE TABLE hmo (
    id         uuid         PRIMARY KEY DEFAULT gen_random_uuid(),
    name       varchar(120) NOT NULL UNIQUE,
    active     boolean      NOT NULL DEFAULT true,
    created_at timestamptz  NOT NULL
);

CREATE TABLE hmo_cover (
    hmo_id        uuid        NOT NULL REFERENCES hmo (id),
    kind          varchar(12) NOT NULL CHECK (kind IN ('VISIT', 'LAB', 'MEDICINE', 'BED_NIGHT', 'THEATRE_HOUR', 'AMBULANCE')),
    share_percent integer     NOT NULL CHECK (share_percent BETWEEN 0 AND 100),
    PRIMARY KEY (hmo_id, kind)
);

CREATE TABLE patient_hmo (
    patient_id     uuid        PRIMARY KEY REFERENCES patients (id),
    hmo_id         uuid        NOT NULL REFERENCES hmo (id),
    enrolee_number varchar(40) NOT NULL,
    set_by         uuid        NOT NULL,
    set_at         timestamptz NOT NULL
);

-- COVERED: the scheme pays all of it; nothing is left for the patient.
ALTER TABLE charge DROP CONSTRAINT charge_status_check;
ALTER TABLE charge ADD CONSTRAINT charge_status_check CHECK (status IN ('OPEN', 'PAID', 'VOID', 'COVERED'));
ALTER TABLE charge ADD COLUMN hmo_id      uuid REFERENCES hmo (id);
ALTER TABLE charge ADD COLUMN hmo_kobo    bigint NOT NULL DEFAULT 0 CHECK (hmo_kobo >= 0);
ALTER TABLE charge ADD COLUMN hmo_enrolee varchar(40);
ALTER TABLE charge DROP CONSTRAINT charge_discount_not_more;
ALTER TABLE charge ADD CONSTRAINT charge_discount_not_more CHECK (discount_kobo + hmo_kobo <= unit_kobo * quantity);
ALTER TABLE charge ADD CONSTRAINT charge_hmo_has_scheme CHECK (hmo_kobo = 0 OR (hmo_id IS NOT NULL AND hmo_enrolee IS NOT NULL));
CREATE INDEX charge_hmo_claims ON charge (hmo_id, created_at) WHERE hmo_kobo > 0;
