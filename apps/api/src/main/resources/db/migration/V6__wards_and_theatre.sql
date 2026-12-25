-- Wards, beds and admissions; theatres, surgeries and the safety checks before each one.

CREATE EXTENSION IF NOT EXISTS btree_gist;

CREATE TABLE ward (
    id       uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
    code     varchar(10) NOT NULL UNIQUE,
    name     varchar(60) NOT NULL,
    position integer     NOT NULL
);

CREATE TABLE bed (
    id       uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
    ward_id  uuid        NOT NULL REFERENCES ward (id),
    label    varchar(20) NOT NULL,
    position integer     NOT NULL,
    state    varchar(10) NOT NULL DEFAULT 'FREE' CHECK (state IN ('FREE', 'OCCUPIED', 'CLEANING', 'CLOSED')),
    UNIQUE (ward_id, label)
);

INSERT INTO ward (code, name, position) VALUES
    ('W1',  'Ward 1 · General', 1),
    ('W2',  'Ward 2 · Heart',   2),
    ('KIDS','Children',         3),
    ('WOM', 'Women''s ward',    4),
    ('ICU', 'Intensive care',   5);

INSERT INTO bed (ward_id, label, position)
SELECT w.id, 'Bed ' || n, n
FROM ward w
JOIN (VALUES ('W1', 20), ('W2', 12), ('KIDS', 10), ('WOM', 8), ('ICU', 4)) AS size (code, beds) ON size.code = w.code
CROSS JOIN LATERAL generate_series(1, size.beds) AS n;

CREATE TABLE admission (
    id                uuid          PRIMARY KEY,
    patient_id        uuid          NOT NULL REFERENCES patients (id),
    visit_id          uuid          REFERENCES visit (id),
    ward_id           uuid          NOT NULL REFERENCES ward (id),
    bed_id            uuid          REFERENCES bed (id),
    status            varchar(12)   NOT NULL CHECK (status IN ('REQUESTED', 'ADMITTED', 'DISCHARGED', 'CANCELLED')),
    reason            varchar(500)  NOT NULL,
    care_plan         varchar(1000),
    requested_by      uuid          NOT NULL REFERENCES doctor (id),
    requested_at      timestamptz   NOT NULL,
    bed_given_by      uuid,
    admitted_at       timestamptz,
    discharged_by     uuid,
    discharged_at     timestamptz,
    discharge_summary varchar(2000),
    cancelled_at      timestamptz,
    CONSTRAINT admission_bed_when_admitted CHECK (status <> 'ADMITTED' OR bed_id IS NOT NULL),
    CONSTRAINT admission_summary_on_discharge CHECK (status <> 'DISCHARGED' OR discharge_summary IS NOT NULL)
);
-- One open admission per patient, and one patient per bed.
CREATE UNIQUE INDEX admission_one_open_per_patient ON admission (patient_id) WHERE status IN ('REQUESTED', 'ADMITTED');
CREATE UNIQUE INDEX admission_one_per_bed ON admission (bed_id) WHERE status = 'ADMITTED';
CREATE INDEX admission_status_idx ON admission (status, requested_at);

CREATE TABLE theatre (
    id       uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
    name     varchar(40) NOT NULL UNIQUE,
    position integer     NOT NULL
);
INSERT INTO theatre (name, position) VALUES ('Theatre 1', 1), ('Theatre 2', 2);

CREATE TABLE surgery (
    id          uuid         PRIMARY KEY,
    patient_id  uuid         NOT NULL REFERENCES patients (id),
    procedure   varchar(160) NOT NULL,
    urgency     varchar(10)  NOT NULL CHECK (urgency IN ('TODAY', 'WEEK', 'PLANNED')),
    theatre_id  uuid         NOT NULL REFERENCES theatre (id),
    starts_at   timestamptz  NOT NULL,
    ends_at     timestamptz  NOT NULL,
    surgeon_id  uuid         NOT NULL REFERENCES doctor (id),
    status      varchar(12)  NOT NULL CHECK (status IN ('BOOKED', 'IN_THEATRE', 'DONE', 'CANCELLED')),
    booked_at   timestamptz  NOT NULL,
    started_at  timestamptz,
    finished_at timestamptz,
    cancelled_at timestamptz,
    CHECK (ends_at > starts_at),
    -- Two surgeries never share a theatre at the same time.
    CONSTRAINT surgery_no_overlap EXCLUDE USING gist (theatre_id WITH =, tstzrange(starts_at, ends_at) WITH &&)
        WHERE (status <> 'CANCELLED')
);
CREATE INDEX surgery_day_idx ON surgery (starts_at);

-- The safety checks ticked before a surgery. No surgery starts until all are ticked.
CREATE TABLE surgery_check (
    surgery_id uuid        NOT NULL REFERENCES surgery (id) ON DELETE CASCADE,
    check_key  varchar(20) NOT NULL CHECK (check_key IN ('CONSENT', 'FASTING', 'BLOOD', 'ALLERGY_BAND', 'ANAESTHETIST', 'SITE_MARKED')),
    done_by    uuid        NOT NULL,
    done_at    timestamptz NOT NULL,
    PRIMARY KEY (surgery_id, check_key)
);
