-- Phase 1, first slice: staff PIN sign-in, hospital numbers, walk-ins, visits, vitals and allergies.

-- Every patient gets a hospital number (PT-00001) that staff read out and print.
CREATE SEQUENCE patient_number_seq START 1;
ALTER TABLE patients
    ADD COLUMN hospital_number varchar(12) NOT NULL UNIQUE
        DEFAULT 'PT-' || lpad(nextval('patient_number_seq')::text, 5, '0');

-- A walk-in can be seen before they have an app account, an address or a known birthday.
-- Account fields stay required for anyone who signs in (PatientService checks that).
ALTER TABLE patients
    ALTER COLUMN email DROP NOT NULL,
    ALTER COLUMN email_hash DROP NOT NULL,
    ALTER COLUMN password DROP NOT NULL,
    ALTER COLUMN address DROP NOT NULL,
    ALTER COLUMN date_of_birth DROP NOT NULL,
    ALTER COLUMN phone_number DROP NOT NULL,
    ALTER COLUMN emergency_contact_name DROP NOT NULL,
    ALTER COLUMN emergency_contact_phone DROP NOT NULL,
    ALTER COLUMN emergency_contact_relationship DROP NOT NULL;
ALTER TABLE patients DROP CONSTRAINT IF EXISTS patients_gender_check;
ALTER TABLE patients ADD CONSTRAINT patients_gender_check CHECK (gender IN ('MALE', 'FEMALE', 'OTHER', 'UNKNOWN'));

-- Staff sign in on shared ward computers with their staff number and a 6-digit PIN.
-- Five wrong PINs lock the number for 15 minutes.
CREATE TABLE staff_pin (
    staff_number    varchar(20)  PRIMARY KEY,
    account_role    varchar(20)  NOT NULL CHECK (account_role IN ('DOCTOR', 'NURSE', 'PHARMACIST', 'CREW', 'ADMIN')),
    account_id      uuid         NOT NULL,
    pin_hash        varchar(100) NOT NULL,
    failed_attempts integer      NOT NULL DEFAULT 0,
    locked_until    timestamptz,
    changed_at      timestamptz  NOT NULL DEFAULT now(),
    UNIQUE (account_role, account_id)
);

-- What a patient reacts badly to. Shown on every screen that shows the patient.
CREATE TABLE patient_allergy (
    id          uuid         PRIMARY KEY,
    patient_id  uuid         NOT NULL REFERENCES patients (id) ON DELETE CASCADE,
    substance   varchar(120) NOT NULL,
    reaction    varchar(255),
    recorded_by uuid         NOT NULL,
    recorded_at timestamptz  NOT NULL DEFAULT now()
);
CREATE INDEX patient_allergy_patient_idx ON patient_allergy (patient_id);

-- One trip to the clinic: from check-in (or walk-in) to the doctor finishing.
CREATE TABLE visit (
    id             uuid         PRIMARY KEY,
    patient_id     uuid         NOT NULL REFERENCES patients (id),
    appointment_id uuid         UNIQUE REFERENCES appointment (id),
    doctor_id      uuid         REFERENCES doctor (id),
    kind           varchar(10)  NOT NULL CHECK (kind IN ('BOOKED', 'WALK_IN')),
    priority       varchar(10)  NOT NULL CHECK (priority IN ('ROUTINE', 'SOON', 'FIRST')),
    reason         text,
    status         varchar(20)  NOT NULL CHECK (status IN ('WAITING', 'READY', 'WITH_DOCTOR', 'DONE', 'LEFT')),
    arrived_at     timestamptz  NOT NULL DEFAULT now(),
    seen_at        timestamptz,
    finished_at    timestamptz,
    checked_in_by  uuid         NOT NULL
);
CREATE INDEX visit_arrived_idx ON visit (arrived_at);
CREATE INDEX visit_doctor_idx ON visit (doctor_id, arrived_at);

-- A set of readings. A new reading adds a row; the latest one counts.
-- sent = false is a draft the nurse will finish later.
CREATE TABLE vital_signs (
    id          uuid         PRIMARY KEY,
    visit_id    uuid         NOT NULL REFERENCES visit (id) ON DELETE CASCADE,
    patient_id  uuid         NOT NULL REFERENCES patients (id),
    systolic    integer      CHECK (systolic BETWEEN 40 AND 300),
    diastolic   integer      CHECK (diastolic BETWEEN 20 AND 200),
    pulse       integer      CHECK (pulse BETWEEN 20 AND 250),
    temperature numeric(4,1) CHECK (temperature BETWEEN 30 AND 45),
    spo2        integer      CHECK (spo2 BETWEEN 50 AND 100),
    resp_rate   integer      CHECK (resp_rate BETWEEN 4 AND 80),
    weight_kg   numeric(5,1) CHECK (weight_kg BETWEEN 0.5 AND 400),
    note        text,
    sent        boolean      NOT NULL,
    recorded_by uuid         NOT NULL,
    recorded_at timestamptz  NOT NULL DEFAULT now()
);
CREATE INDEX vital_signs_visit_idx ON vital_signs (visit_id, recorded_at DESC);
CREATE INDEX vital_signs_patient_idx ON vital_signs (patient_id, recorded_at DESC);
