-- The nurse's ward work: medicine orders and rounds, ward obs, handover notes and tasks.

-- Ward obs belong to a stay, not a clinic visit.
ALTER TABLE vital_signs ALTER COLUMN visit_id DROP NOT NULL;
ALTER TABLE vital_signs ADD COLUMN admission_id uuid REFERENCES admission (id);
ALTER TABLE vital_signs ADD CONSTRAINT vital_signs_visit_or_stay
    CHECK ((visit_id IS NULL) <> (admission_id IS NULL));
CREATE INDEX vital_signs_admission_idx ON vital_signs (admission_id, recorded_at DESC);

-- A doctor's order for a medicine on the ward, given at set times each day (Lagos time).
-- times holds "HH:MM" values. The order ends when the doctor stops it or the patient goes home.
CREATE TABLE ward_med_order (
    id           uuid          PRIMARY KEY,
    admission_id uuid          NOT NULL REFERENCES admission (id),
    medicine_id  uuid          NOT NULL REFERENCES medicine (id),
    dose         varchar(40)   NOT NULL,
    route        varchar(40)   NOT NULL,
    times        varchar(5)[]  NOT NULL CHECK (cardinality(times) BETWEEN 1 AND 8),
    why          varchar(120),
    check_first  varchar(200),
    ordered_by   uuid          NOT NULL REFERENCES doctor (id),
    ordered_at   timestamptz   NOT NULL,
    stopped_by   uuid,
    stopped_at   timestamptz
);
CREATE INDEX ward_med_order_admission_idx ON ward_med_order (admission_id);

-- What happened to each dose at its due time. GIVEN needs the wristband checked.
CREATE TABLE ward_dose (
    id          uuid         PRIMARY KEY,
    order_id    uuid         NOT NULL REFERENCES ward_med_order (id),
    due_at      timestamptz  NOT NULL,
    status      varchar(10)  NOT NULL CHECK (status IN ('GIVEN', 'HELD', 'REFUSED')),
    reason      varchar(300),
    band_checked boolean     NOT NULL,
    done_by     uuid         NOT NULL,
    done_at     timestamptz  NOT NULL,
    UNIQUE (order_id, due_at),
    CHECK (status <> 'GIVEN' OR band_checked),
    CHECK (status = 'GIVEN' OR reason IS NOT NULL)
);

-- The nurse's note on a ward patient for the next shift. Each save adds a row; the latest counts.
CREATE TABLE handover_note (
    id           uuid          PRIMARY KEY,
    admission_id uuid          NOT NULL REFERENCES admission (id),
    about        varchar(300),
    changed      varchar(500),
    watch        varchar(300),
    written_by   uuid          NOT NULL,
    written_at   timestamptz   NOT NULL
);
CREATE INDEX handover_note_admission_idx ON handover_note (admission_id, written_at DESC);

-- A to-do for the nursing team: on a ward, for a patient, or just for the shift.
CREATE TABLE nurse_task (
    id         uuid          PRIMARY KEY,
    ward_id    uuid          REFERENCES ward (id),
    patient_id uuid          REFERENCES patients (id),
    what       varchar(200)  NOT NULL,
    due_at     timestamptz,
    created_by uuid          NOT NULL,
    created_at timestamptz   NOT NULL,
    done_by    uuid,
    done_at    timestamptz
);
CREATE INDEX nurse_task_open_idx ON nurse_task (created_at) WHERE done_at IS NULL;
