-- "As needed" (PRN) ward medicines. The doctor sets the shortest gap between doses and the
-- most in 24 hours; Ìlera only holds the nurse to what the doctor wrote.
ALTER TABLE ward_med_order ADD COLUMN prn boolean NOT NULL DEFAULT false;
ALTER TABLE ward_med_order ADD COLUMN prn_every_hours integer CHECK (prn_every_hours BETWEEN 1 AND 72);
ALTER TABLE ward_med_order ADD COLUMN prn_max_a_day integer CHECK (prn_max_a_day BETWEEN 1 AND 24);
-- How many units (tablets, vials) one dose takes from the ward cupboard.
ALTER TABLE ward_med_order ADD COLUMN units_per_dose integer NOT NULL DEFAULT 1 CHECK (units_per_dose BETWEEN 1 AND 20);
ALTER TABLE ward_med_order DROP CONSTRAINT ward_med_order_times_check;
ALTER TABLE ward_med_order ADD CONSTRAINT ward_med_order_times_check CHECK (
    (prn AND cardinality(times) = 0 AND prn_every_hours IS NOT NULL AND prn_max_a_day IS NOT NULL)
    OR (NOT prn AND cardinality(times) BETWEEN 1 AND 8));

-- The medicines kept on each ward. The pharmacy issues them; each dose given takes them off;
-- a nurse's count sets them right. on_hand can go below zero: a dose is never held for a count.
CREATE TABLE ward_stock (
    ward_id     uuid         NOT NULL REFERENCES ward (id),
    medicine_id uuid         NOT NULL REFERENCES medicine (id),
    on_hand     integer      NOT NULL,
    counted_by  uuid,
    counted_at  timestamptz,
    PRIMARY KEY (ward_id, medicine_id)
);

CREATE TABLE ward_stock_move (
    id          uuid         PRIMARY KEY,
    ward_id     uuid         NOT NULL REFERENCES ward (id),
    medicine_id uuid         NOT NULL REFERENCES medicine (id),
    change      integer      NOT NULL,
    reason      varchar(10)  NOT NULL CHECK (reason IN ('ISSUED', 'GIVEN', 'COUNTED')),
    dose_id     uuid         REFERENCES ward_dose (id),
    note        varchar(200),
    done_by     uuid         NOT NULL,
    done_at     timestamptz  NOT NULL
);
CREATE INDEX ward_stock_move_idx ON ward_stock_move (ward_id, medicine_id, done_at);

ALTER TABLE stock_movement DROP CONSTRAINT IF EXISTS stock_movement_reason_check;
ALTER TABLE stock_movement ADD CONSTRAINT stock_movement_reason_check
    CHECK (reason IN ('DISPENSED', 'RECEIVED', 'COUNTED', 'WRITTEN_OFF', 'TO_WARD'));
