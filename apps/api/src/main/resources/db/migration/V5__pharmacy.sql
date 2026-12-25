-- Pharmacy: the medicines we stock, prescriptions, and every change in stock.
--
-- allergy_group links a medicine to the allergy a patient may have recorded
-- (amoxicillin -> penicillin). The list below is development data: a
-- pharmacist must review the medicines and their groups before real use.

CREATE TABLE medicine (
    id            uuid         PRIMARY KEY DEFAULT gen_random_uuid(),
    name          varchar(120) NOT NULL,
    strength      varchar(40)  NOT NULL,
    form          varchar(40)  NOT NULL,
    shelf         varchar(20)  NOT NULL,
    in_stock      integer      NOT NULL CHECK (in_stock >= 0),
    reorder_level integer      NOT NULL CHECK (reorder_level >= 0),
    allergy_group varchar(60),
    active        boolean      NOT NULL DEFAULT true,
    UNIQUE (name, strength, form)
);

INSERT INTO medicine (name, strength, form, shelf, in_stock, reorder_level, allergy_group) VALUES
    ('Amlodipine',            '10 mg',  'tablets',   'B4',     140,  300, NULL),
    ('Amlodipine',            '5 mg',   'tablets',   'B4',     600,  300, NULL),
    ('Azithromycin',          '500 mg', 'tablets',   'A2',      45,  100, NULL),
    ('Atorvastatin',          '20 mg',  'tablets',   'B5',     820,  300, NULL),
    ('Metformin',             '500 mg', 'tablets',   'C1',    1200,  400, NULL),
    ('Furosemide',            '40 mg',  'injection', 'Fridge',  18,   30, NULL),
    ('Amoxicillin',           '500 mg', 'capsules',  'A1',     180,  120, 'penicillin'),
    ('Paracetamol',           '1 g',    'tablets',   'D2',    2400,  800, NULL),
    ('Insulin, short acting', '100 units/mL', 'pens', 'Fridge', 24,   12, NULL),
    ('Bisoprolol',            '2.5 mg', 'tablets',   'B6',     300,  150, NULL),
    ('Aspirin',               '75 mg',  'tablets',   'D1',     900,  300, NULL),
    ('Lisinopril',            '10 mg',  'tablets',   'B3',     250,  150, NULL);

CREATE SEQUENCE prescription_number_seq START 1;

CREATE TABLE prescription (
    id            uuid         PRIMARY KEY,
    reference     varchar(12)  NOT NULL UNIQUE DEFAULT ('RX-' || lpad(nextval('prescription_number_seq')::text, 5, '0')),
    patient_id    uuid         NOT NULL REFERENCES patients (id),
    visit_id      uuid         REFERENCES visit (id),
    prescribed_by uuid         NOT NULL REFERENCES doctor (id),
    prescribed_at timestamptz  NOT NULL,
    status        varchar(12)  NOT NULL CHECK (status IN ('NEW', 'PREPARING', 'READY', 'COLLECTED', 'CANCELLED')),
    prepared_by   uuid,
    preparing_at  timestamptz,
    checked_by    uuid,
    ready_at      timestamptz,
    handed_by     uuid,
    collected_at  timestamptz,
    cancelled_at  timestamptz,
    -- The second check is done by someone else.
    CONSTRAINT prescription_second_person CHECK (checked_by IS NULL OR checked_by <> prepared_by)
);
CREATE INDEX prescription_status_idx  ON prescription (status, prescribed_at);
CREATE INDEX prescription_patient_idx ON prescription (patient_id, prescribed_at);
CREATE INDEX prescription_visit_idx   ON prescription (visit_id);

CREATE TABLE prescription_item (
    id              uuid         PRIMARY KEY,
    prescription_id uuid         NOT NULL REFERENCES prescription (id) ON DELETE CASCADE,
    position        integer      NOT NULL,
    medicine_id     uuid         NOT NULL REFERENCES medicine (id),
    directions      varchar(300) NOT NULL,
    quantity        integer      NOT NULL CHECK (quantity > 0 AND quantity <= 1000),
    UNIQUE (prescription_id, position)
);

-- Every change in stock, append-only. Used to explain counts and, later, to forecast.
CREATE TABLE stock_movement (
    id              uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
    medicine_id     uuid        NOT NULL REFERENCES medicine (id),
    change          integer     NOT NULL CHECK (change <> 0),
    reason          varchar(12) NOT NULL CHECK (reason IN ('DISPENSED', 'RECEIVED', 'COUNTED')),
    prescription_id uuid        REFERENCES prescription (id),
    done_by         uuid,
    done_at         timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX stock_movement_medicine_idx ON stock_movement (medicine_id, done_at);

CREATE FUNCTION stock_movement_append_only() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'stock_movement is append-only';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER stock_movement_no_change BEFORE UPDATE OR DELETE ON stock_movement
    FOR EACH ROW EXECUTE FUNCTION stock_movement_append_only();
