-- A patient's "forgot password" link. Only a hash of the link's token is kept; it works once,
-- for 30 minutes.
CREATE TABLE password_reset (
    token_hash  varchar(64)  PRIMARY KEY,
    patient_id  uuid         NOT NULL REFERENCES patients (id),
    created_at  timestamptz  NOT NULL,
    expires_at  timestamptz  NOT NULL,
    used_at     timestamptz
);
CREATE INDEX password_reset_patient_idx ON password_reset (patient_id, created_at);
