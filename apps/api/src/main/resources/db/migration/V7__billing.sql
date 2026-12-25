-- Billing: prices, the charges on a patient's bill, and payments against them.
-- Money is in kobo (1 naira = 100 kobo), as Paystack counts it.
--
-- The prices below are development data. The hospital's finance team sets the
-- real ones before use.

CREATE TABLE price (
    kind        varchar(12)  NOT NULL CHECK (kind IN ('VISIT', 'LAB', 'MEDICINE', 'BED_NIGHT', 'THEATRE_HOUR')),
    code        varchar(60)  NOT NULL,
    amount_kobo bigint       NOT NULL CHECK (amount_kobo >= 0),
    PRIMARY KEY (kind, code)
);

INSERT INTO price (kind, code, amount_kobo) VALUES
    ('VISIT', 'CLINIC', 1000000),
    ('LAB', 'FBC', 500000), ('LAB', 'MAL', 300000), ('LAB', 'LIPID', 800000), ('LAB', 'HBA1C', 700000),
    ('LAB', 'UE', 600000), ('LAB', 'URINE', 250000), ('LAB', 'ECG', 800000), ('LAB', 'CXR', 1200000),
    ('BED_NIGHT', 'W1', 2000000), ('BED_NIGHT', 'W2', 2500000), ('BED_NIGHT', 'KIDS', 2000000),
    ('BED_NIGHT', 'WOM', 2200000), ('BED_NIGHT', 'ICU', 9000000),
    ('THEATRE_HOUR', 'STANDARD', 15000000);

-- One price per unit (a tablet, a capsule, a vial, a pen) for every medicine.
INSERT INTO price (kind, code, amount_kobo)
SELECT 'MEDICINE', m.id::text, p.kobo
FROM medicine m
JOIN (VALUES
    ('Amlodipine', '10 mg', 10000), ('Amlodipine', '5 mg', 8000), ('Azithromycin', '500 mg', 60000),
    ('Atorvastatin', '20 mg', 15000), ('Metformin', '500 mg', 5000), ('Furosemide', '40 mg', 120000),
    ('Amoxicillin', '500 mg', 7000), ('Paracetamol', '1 g', 3000), ('Insulin, short acting', '100 units/mL', 450000),
    ('Bisoprolol', '2.5 mg', 12000), ('Aspirin', '75 mg', 2000), ('Lisinopril', '10 mg', 9000)
) AS p (name, strength, kobo) ON p.name = m.name AND p.strength = m.strength;

CREATE TABLE charge (
    id          uuid         PRIMARY KEY,
    patient_id  uuid         NOT NULL REFERENCES patients (id),
    kind        varchar(12)  NOT NULL CHECK (kind IN ('VISIT', 'LAB', 'MEDICINE', 'BED_NIGHT', 'THEATRE_HOUR')),
    description varchar(160) NOT NULL,
    quantity    integer      NOT NULL CHECK (quantity > 0),
    unit_kobo   bigint       NOT NULL CHECK (unit_kobo >= 0),
    amount_kobo bigint       NOT NULL CHECK (amount_kobo >= 0),
    -- What it is for: a visit, lab order, prescription item, admission or surgery.
    source_type varchar(20)  NOT NULL,
    source_id   uuid         NOT NULL,
    status      varchar(8)   NOT NULL CHECK (status IN ('OPEN', 'PAID', 'VOID')),
    payment_id  uuid,
    created_at  timestamptz  NOT NULL,
    voided_at   timestamptz,
    CONSTRAINT charge_paid_has_payment CHECK ((status = 'PAID') = (payment_id IS NOT NULL))
);
-- One live charge for each thing.
CREATE UNIQUE INDEX charge_one_per_source ON charge (source_type, source_id) WHERE status <> 'VOID';
CREATE INDEX charge_patient_idx ON charge (patient_id, status);

CREATE SEQUENCE receipt_number_seq START 1;

CREATE TABLE payment (
    id           uuid         PRIMARY KEY,
    reference    varchar(40)  NOT NULL UNIQUE,
    receipt      varchar(12)  UNIQUE,
    patient_id   uuid         NOT NULL REFERENCES patients (id),
    amount_kobo  bigint       NOT NULL CHECK (amount_kobo > 0),
    method       varchar(16)  NOT NULL CHECK (method IN ('CASH', 'CARD_AT_DESK', 'TRANSFER_AT_DESK', 'PAYSTACK')),
    status       varchar(10)  NOT NULL CHECK (status IN ('PENDING', 'SUCCESS', 'FAILED')),
    channel      varchar(30),
    taken_by     uuid,
    created_at   timestamptz  NOT NULL,
    paid_at      timestamptz,
    -- Set when money came in for charges that were already paid: someone must refund or apply it.
    needs_review boolean      NOT NULL DEFAULT false,
    CONSTRAINT payment_receipt_when_paid CHECK ((status = 'SUCCESS') = (receipt IS NOT NULL))
);
CREATE INDEX payment_patient_idx ON payment (patient_id, created_at);
CREATE INDEX payment_paid_idx ON payment (status, paid_at);

ALTER TABLE charge ADD CONSTRAINT charge_payment_fk FOREIGN KEY (payment_id) REFERENCES payment (id);

-- Which charges a payment is for. A failed payment keeps its list, for the record.
CREATE TABLE payment_charge (
    payment_id uuid NOT NULL REFERENCES payment (id),
    charge_id  uuid NOT NULL REFERENCES charge (id),
    PRIMARY KEY (payment_id, charge_id)
);
