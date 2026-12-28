-- A sample medical certificate of cause of death, in the international layout (Part I: the
-- chain of causes, (a) the direct cause back to (d) the underlying one, each with how long it
-- lasted; Part II: other conditions that contributed). Made up for this test app: every copy
-- says it is a specimen and not valid for registration. The doctor types every cause; Ìlera
-- suggests none. One per death, and it cannot be changed once signed.
CREATE SEQUENCE death_certificate_number_seq;

CREATE TABLE death_certificate (
    death_id         uuid          PRIMARY KEY REFERENCES death_record (id),
    number           varchar(14)   NOT NULL UNIQUE DEFAULT 'MCCD-' || lpad(nextval('death_certificate_number_seq')::text, 5, '0'),
    cause_a          varchar(300)  NOT NULL CHECK (length(btrim(cause_a)) > 0),
    interval_a       varchar(40),
    cause_b          varchar(300),
    interval_b       varchar(40),
    cause_c          varchar(300),
    interval_c       varchar(40),
    cause_d          varchar(300),
    interval_d       varchar(40),
    other_conditions varchar(600),
    manner           varchar(24)   NOT NULL CHECK (manner IN ('NATURAL', 'ACCIDENT', 'SELF_HARM', 'ASSAULT',
                                       'PENDING_INVESTIGATION', 'UNDETERMINED')),
    autopsy          varchar(8)    NOT NULL CHECK (autopsy IN ('NO', 'PLANNED', 'DONE')),
    pregnancy        varchar(16)   CHECK (pregnancy IN ('NOT_PREGNANT', 'PREGNANT', 'WITHIN_42_DAYS', 'UNKNOWN')),
    certified_by     uuid          NOT NULL,
    doctor_name      varchar(160)  NOT NULL,
    mdcn_number      varchar(20)   NOT NULL CHECK (length(btrim(mdcn_number)) > 0),
    certified_at     timestamptz   NOT NULL,
    -- No gaps in the chain: (c) needs (b), (d) needs (c).
    CONSTRAINT certificate_chain CHECK ((cause_c IS NULL OR cause_b IS NOT NULL) AND (cause_d IS NULL OR cause_c IS NOT NULL))
);
