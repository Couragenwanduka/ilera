-- Pharmacy stock by batch, restock requests the admin approves, and a log of safety holds.

-- A delivery of one medicine, with its own batch number and expiry date.
-- medicine.in_stock stays the shelf total. Stock that came in before batches were tracked
-- is the part of in_stock not covered by any batch.
CREATE TABLE medicine_batch (
    id          uuid         PRIMARY KEY,
    medicine_id uuid         NOT NULL REFERENCES medicine (id),
    batch_no    varchar(40)  NOT NULL,
    expires_on  date         NOT NULL,
    received    integer      NOT NULL CHECK (received > 0),
    left_now    integer      NOT NULL CHECK (left_now >= 0 AND left_now <= received),
    received_by uuid         NOT NULL,
    received_at timestamptz  NOT NULL,
    UNIQUE (medicine_id, batch_no)
);
CREATE INDEX medicine_batch_use_idx ON medicine_batch (medicine_id, expires_on) WHERE left_now > 0;

-- Write-offs (out of date, damaged, sent back) are stock changes too.
ALTER TABLE stock_movement DROP CONSTRAINT IF EXISTS stock_movement_reason_check;
ALTER TABLE stock_movement ADD CONSTRAINT stock_movement_reason_check
    CHECK (reason IN ('DISPENSED', 'RECEIVED', 'COUNTED', 'WRITTEN_OFF'));
ALTER TABLE stock_movement ADD COLUMN batch_id uuid REFERENCES medicine_batch (id);
ALTER TABLE stock_movement ADD COLUMN note varchar(200);

-- The pharmacy asks for stock; the admin approves (and may change amounts) or sends it back;
-- the pharmacy receives what came, batch by batch.
CREATE SEQUENCE restock_number_seq START 1;
CREATE TABLE restock_request (
    id            uuid         PRIMARY KEY,
    reference     varchar(12)  NOT NULL UNIQUE DEFAULT ('RQ-' || lpad(nextval('restock_number_seq')::text, 5, '0')),
    status        varchar(10)  NOT NULL CHECK (status IN ('ASKED', 'APPROVED', 'SENT_BACK', 'RECEIVED', 'CANCELLED')),
    note          varchar(500),
    asked_by      uuid         NOT NULL,
    asked_at      timestamptz  NOT NULL,
    decided_by    uuid,
    decided_at    timestamptz,
    decision_note varchar(500),
    received_by   uuid,
    received_at   timestamptz
);
CREATE INDEX restock_request_status_idx ON restock_request (status, asked_at DESC);

-- unit_cost_kobo is what the pharmacy expects to pay, as they typed it. Optional.
CREATE TABLE restock_line (
    id             uuid     PRIMARY KEY,
    request_id     uuid     NOT NULL REFERENCES restock_request (id) ON DELETE CASCADE,
    medicine_id    uuid     NOT NULL REFERENCES medicine (id),
    asked_qty      integer  NOT NULL CHECK (asked_qty > 0 AND asked_qty <= 100000),
    approved_qty   integer  CHECK (approved_qty >= 0),
    received_qty   integer  CHECK (received_qty >= 0),
    unit_cost_kobo bigint   CHECK (unit_cost_kobo >= 0),
    batch_id       uuid     REFERENCES medicine_batch (id),
    UNIQUE (request_id, medicine_id)
);

-- Each time the allergy check stopped a prescription. The prescription itself was never
-- saved, so this is the only trace of the near miss.
CREATE TABLE prescription_hold (
    id          uuid         PRIMARY KEY,
    patient_id  uuid         NOT NULL REFERENCES patients (id),
    doctor_id   uuid         NOT NULL REFERENCES doctor (id),
    medicine_id uuid         NOT NULL REFERENCES medicine (id),
    reason      varchar(300) NOT NULL,
    held_at     timestamptz  NOT NULL
);
CREATE INDEX prescription_hold_at_idx ON prescription_hold (held_at DESC);
