-- Phase 0: staff who are not doctors, an append-only audit log, and patient consent.

-- Hibernate once gave every patient a default password of 'changeme'. No account should get one silently.
ALTER TABLE patients ALTER COLUMN password DROP DEFAULT;

-- Nurses, pharmacists and ambulance crew. Doctors and admins keep their own tables for now.
-- Email and phone are AES-GCM encrypted with iv, like the other people tables.
CREATE TABLE staff (
    id           uuid         PRIMARY KEY,
    staff_number varchar(20)  NOT NULL UNIQUE,
    first_name   varchar(255) NOT NULL,
    last_name    varchar(255) NOT NULL,
    role         varchar(20)  NOT NULL CHECK (role IN ('NURSE', 'PHARMACIST', 'CREW')),
    unit         varchar(255) NOT NULL,
    email        varchar(255) NOT NULL,
    email_hash   varchar(255) NOT NULL UNIQUE,
    phone_number varchar(255) NOT NULL,
    iv           varchar(255) NOT NULL,
    password     varchar(255) NOT NULL,
    active       boolean      NOT NULL DEFAULT true,
    created_at   timestamptz  NOT NULL DEFAULT now()
);

-- One row per API request: who, what, which patient, and the result.
-- No names, emails or request bodies are stored here.
CREATE TABLE audit_event (
    id          bigserial    PRIMARY KEY,
    at          timestamptz  NOT NULL DEFAULT now(),
    actor_id    uuid,
    actor_role  varchar(20),
    action      varchar(10)  NOT NULL,
    method      varchar(10)  NOT NULL,
    path        varchar(500) NOT NULL,
    patient_id  uuid,
    status      integer      NOT NULL,
    ip          varchar(64)
);
CREATE INDEX audit_event_patient_idx ON audit_event (patient_id, at DESC);
CREATE INDEX audit_event_actor_idx ON audit_event (actor_id, at DESC);

-- The log can only grow. Fixing a row means adding a new one.
CREATE FUNCTION audit_event_is_append_only() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'audit_event rows cannot be changed or deleted';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER audit_event_no_change
    BEFORE UPDATE OR DELETE ON audit_event
    FOR EACH ROW EXECUTE FUNCTION audit_event_is_append_only();

-- Every consent choice a patient makes, kept as history. The latest row per kind is the current answer.
-- No row means no.
CREATE TABLE patient_consent (
    id          uuid         PRIMARY KEY,
    patient_id  uuid         NOT NULL REFERENCES patients (id) ON DELETE CASCADE,
    kind        varchar(30)  NOT NULL CHECK (kind IN ('SHARE_WITH_PARTNERS', 'MODEL_TRAINING', 'REMINDERS')),
    granted     boolean      NOT NULL,
    wording     varchar(20)  NOT NULL,
    recorded_by uuid         NOT NULL,
    recorded_at timestamptz  NOT NULL DEFAULT now()
);
CREATE INDEX patient_consent_current_idx ON patient_consent (patient_id, kind, recorded_at DESC);
