-- A one-time code the desk gives a walk-in, so the app account they make joins their desk
-- record instead of starting a new one. Only a hash is kept; five wrong tries end the code.
CREATE TABLE patient_app_code (
    patient_id  uuid         PRIMARY KEY REFERENCES patients (id),
    code_hash   varchar(64)  NOT NULL,
    issued_by   uuid         NOT NULL,
    issued_at   timestamptz  NOT NULL,
    expires_at  timestamptz  NOT NULL,
    wrong_tries int          NOT NULL DEFAULT 0,
    used_at     timestamptz
);
