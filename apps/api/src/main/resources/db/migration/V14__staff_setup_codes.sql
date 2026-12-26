-- Admin tools: new staff choose their own PIN with a one-time setup code.

-- The admin reads the code to the new staff member (or hands it over on paper). It works
-- once, for 72 hours, and five wrong tries cancel it. Only a hash is stored.
CREATE TABLE staff_setup_code (
    staff_number varchar(20)  PRIMARY KEY,
    account_role varchar(20)  NOT NULL
                 CHECK (account_role IN ('DOCTOR', 'NURSE', 'PHARMACIST', 'CREW', 'LAB', 'ADMIN')),
    account_id   uuid         NOT NULL,
    code_hash    varchar(100) NOT NULL,
    expires_at   timestamptz  NOT NULL,
    attempts     integer      NOT NULL DEFAULT 0,
    created_by   uuid         NOT NULL,
    created_at   timestamptz  NOT NULL,
    UNIQUE (account_role, account_id)
);

-- New staff numbers start above the ones already handed out by hand.
CREATE SEQUENCE staff_number_seq START 1000;
