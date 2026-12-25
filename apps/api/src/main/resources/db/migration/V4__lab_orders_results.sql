-- Phase 1, second slice: lab tests, orders and results.
-- Reference ranges are NOT stored here: each result carries the range and flag the lab reported,
-- because ranges differ between labs, machines, ages and pregnancy.

-- Lab scientists are staff too.
ALTER TABLE staff DROP CONSTRAINT IF EXISTS staff_role_check;
ALTER TABLE staff ADD CONSTRAINT staff_role_check CHECK (role IN ('NURSE', 'PHARMACIST', 'CREW', 'LAB'));
ALTER TABLE staff_pin DROP CONSTRAINT IF EXISTS staff_pin_account_role_check;
ALTER TABLE staff_pin ADD CONSTRAINT staff_pin_account_role_check
    CHECK (account_role IN ('DOCTOR', 'NURSE', 'PHARMACIST', 'CREW', 'LAB', 'ADMIN'));

-- What a doctor can order, and what each test reports.
CREATE TABLE lab_test (
    code     varchar(20)  PRIMARY KEY,
    name     varchar(120) NOT NULL,
    kind     varchar(20)  NOT NULL CHECK (kind IN ('BLOOD', 'URINE', 'IMAGING', 'HEART', 'OTHER')),
    position integer      NOT NULL
);

CREATE TABLE lab_test_item (
    test_code varchar(20)  NOT NULL REFERENCES lab_test (code),
    position  integer      NOT NULL,
    label     varchar(80)  NOT NULL,
    unit      varchar(20),
    PRIMARY KEY (test_code, position)
);

INSERT INTO lab_test (code, name, kind, position) VALUES
    ('FBC',   'Full blood count',  'BLOOD',   1),
    ('MAL',   'Malaria test',      'BLOOD',   2),
    ('LIPID', 'Cholesterol panel', 'BLOOD',   3),
    ('HBA1C', 'HbA1c',             'BLOOD',   4),
    ('UE',    'Kidney function',   'BLOOD',   5),
    ('URINE', 'Urine test',        'URINE',   6),
    ('ECG',   'ECG',               'HEART',   7),
    ('CXR',   'Chest X-ray',       'IMAGING', 8);

INSERT INTO lab_test_item (test_code, position, label, unit) VALUES
    ('FBC', 1, 'Haemoglobin', 'g/dL'), ('FBC', 2, 'White cells', '×10⁹/L'), ('FBC', 3, 'Platelets', '×10⁹/L'),
    ('MAL', 1, 'Malaria parasites', NULL),
    ('LIPID', 1, 'Total', 'mmol/L'), ('LIPID', 2, 'LDL', 'mmol/L'), ('LIPID', 3, 'HDL', 'mmol/L'),
    ('HBA1C', 1, 'HbA1c', '%'),
    ('UE', 1, 'Creatinine', 'µmol/L'), ('UE', 2, 'Sodium', 'mmol/L'), ('UE', 3, 'Potassium', 'mmol/L'),
    ('URINE', 1, 'Protein', NULL), ('URINE', 2, 'Glucose', NULL), ('URINE', 3, 'Blood', NULL),
    ('ECG', 1, 'Rhythm', NULL), ('ECG', 2, 'Rate', 'per min'),
    ('CXR', 1, 'Lungs', NULL), ('CXR', 2, 'Heart size', NULL);

-- LAB-00001 and so on: the number on the sample tube and the report.
CREATE SEQUENCE lab_order_number_seq START 1;

CREATE TABLE lab_order (
    id           uuid         PRIMARY KEY,
    reference    varchar(12)  NOT NULL UNIQUE
                     DEFAULT 'LAB-' || lpad(nextval('lab_order_number_seq')::text, 5, '0'),
    patient_id   uuid         NOT NULL REFERENCES patients (id),
    visit_id     uuid         REFERENCES visit (id),
    test_code    varchar(20)  NOT NULL REFERENCES lab_test (code),
    priority     varchar(10)  NOT NULL CHECK (priority IN ('ROUTINE', 'URGENT')),
    note         varchar(500),
    status       varchar(12)  NOT NULL CHECK (status IN ('ORDERED', 'COLLECTED', 'RESULTED', 'SIGNED', 'CANCELLED')),
    ordered_by   uuid         NOT NULL REFERENCES doctor (id),
    ordered_at   timestamptz  NOT NULL,
    collected_by uuid,
    collected_at timestamptz,
    cancelled_at timestamptz
);
CREATE INDEX lab_order_patient_idx ON lab_order (patient_id, ordered_at DESC);
CREATE INDEX lab_order_doctor_idx ON lab_order (ordered_by, status);
CREATE INDEX lab_order_status_idx ON lab_order (status, ordered_at);

-- The lab's report, and the doctor's sign-off. Patients see it only once signed.
CREATE TABLE lab_result (
    id              uuid         PRIMARY KEY,
    order_id        uuid         NOT NULL UNIQUE REFERENCES lab_order (id),
    summary         varchar(1000),
    reported_by     uuid         NOT NULL,
    reported_at     timestamptz  NOT NULL,
    signed_by       uuid         REFERENCES doctor (id),
    signed_at       timestamptz,
    patient_message text,
    CHECK ((signed_by IS NULL) = (signed_at IS NULL)),
    CHECK (signed_at IS NULL OR patient_message IS NOT NULL)
);

-- One line of a report. value_numeric is filled when the value is a plain number,
-- so trends (and later, models) do not have to parse text.
CREATE TABLE lab_result_value (
    id            uuid          PRIMARY KEY,
    result_id     uuid          NOT NULL REFERENCES lab_result (id) ON DELETE CASCADE,
    position      integer       NOT NULL,
    label         varchar(80)   NOT NULL,
    value         varchar(80)   NOT NULL,
    value_numeric numeric(12,4),
    unit          varchar(20),
    range_text    varchar(80),
    flag          varchar(10)   NOT NULL CHECK (flag IN ('NORMAL', 'HIGH', 'LOW', 'ABNORMAL', 'CRITICAL')),
    UNIQUE (result_id, position)
);
