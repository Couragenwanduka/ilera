-- Emergencies: the department's bays and cases, paging a doctor (and stepping up when nobody
-- answers), alert settings, partners who bring people in, scene risk for the crew, other
-- hospitals a van can go to, and the team's look-back notes on a job.

-- ---- The emergency department ---------------------------------------------------------

CREATE TABLE er_bay (
    code     varchar(10) PRIMARY KEY,
    label    varchar(30) NOT NULL,
    position integer     NOT NULL
);
INSERT INTO er_bay (code, label, position) VALUES
    ('RESUS', 'Resus', 1), ('BAY1', 'Bay 1', 2), ('BAY2', 'Bay 2', 3), ('BAY3', 'Bay 3', 4);

CREATE SEQUENCE er_case_number_seq START 1;

-- One person in emergency. The colour is the nurse's pick; the app never sets it.
-- An unknown person has no patient_id until a record is linked; description says who they are.
CREATE TABLE er_case (
    id              uuid         PRIMARY KEY,
    reference       varchar(12)  NOT NULL UNIQUE DEFAULT 'ER-' || lpad(nextval('er_case_number_seq')::text, 5, '0'),
    patient_id      uuid         REFERENCES patients (id),
    description     varchar(120),
    complaint       varchar(300) NOT NULL,
    arrived_by      varchar(12)  NOT NULL CHECK (arrived_by IN ('WALKED_IN', 'FAMILY', 'TAXI', 'AMBULANCE', 'POLICE', 'PARTNER')),
    colour          varchar(6)   NOT NULL CHECK (colour IN ('RED', 'AMBER', 'GREEN')),
    weapon_wound    boolean      NOT NULL DEFAULT false,
    bay             varchar(10)  REFERENCES er_bay (code),
    ambulance_job_id uuid        REFERENCES ambulance_job (id),
    status          varchar(10)  NOT NULL CHECK (status IN ('OPEN', 'CLOSED')),
    outcome         varchar(10)  CHECK (outcome IN ('THEATRE', 'ADMITTED', 'HOME', 'REFERRED', 'DIED', 'LEFT')),
    outcome_note    varchar(500),
    arrived_at      timestamptz  NOT NULL,
    started_by      uuid         NOT NULL,
    seen_by         uuid,
    seen_at         timestamptz,
    closed_by       uuid,
    closed_at       timestamptz,
    CHECK (patient_id IS NOT NULL OR description IS NOT NULL),
    CHECK ((status = 'CLOSED') = (outcome IS NOT NULL))
);
CREATE UNIQUE INDEX er_case_one_per_bay ON er_case (bay) WHERE status = 'OPEN' AND bay IS NOT NULL;
CREATE INDEX er_case_open_idx ON er_case (arrived_at) WHERE status = 'OPEN';

CREATE TABLE er_case_event (
    id      bigserial    PRIMARY KEY,
    case_id uuid         NOT NULL REFERENCES er_case (id),
    at      timestamptz  NOT NULL,
    by_user uuid,
    text    varchar(300) NOT NULL
);
CREATE INDEX er_case_event_case_idx ON er_case_event (case_id, at);

-- Readings in emergency belong to the case: exactly one of visit, stay or case.
ALTER TABLE vital_signs ADD COLUMN er_case_id uuid REFERENCES er_case (id);
ALTER TABLE vital_signs DROP CONSTRAINT vital_signs_visit_or_stay;
ALTER TABLE vital_signs ADD CONSTRAINT vital_signs_one_place CHECK (num_nonnulls(visit_id, admission_id, er_case_id) = 1);
-- Someone not yet known has no patient record; their readings are linked with the case.
ALTER TABLE vital_signs ALTER COLUMN patient_id DROP NOT NULL;
ALTER TABLE vital_signs ADD CONSTRAINT vital_signs_patient_unless_er CHECK (patient_id IS NOT NULL OR er_case_id IS NOT NULL);

-- ---- Paging a doctor --------------------------------------------------------------------

-- One row of settings. Seconds after the page for each step; quiet hours for ward speakers.
-- Languages are a setting only: the speaker words in each language are not written yet.
CREATE TABLE emergency_settings (
    id              integer      PRIMARY KEY CHECK (id = 1),
    call_after      integer      NOT NULL CHECK (call_after >= 0),
    speaker_after   integer      NOT NULL,
    next_after      integer      NOT NULL,
    quiet_from      time         NOT NULL,
    quiet_to        time         NOT NULL,
    voice           varchar(10)  NOT NULL CHECK (voice IN ('GENERATED', 'RECORDED')),
    languages       varchar(20)[] NOT NULL CHECK (cardinality(languages) >= 1),
    listed_with_112 boolean      NOT NULL DEFAULT false,
    updated_by      uuid,
    updated_at      timestamptz,
    CHECK (call_after < speaker_after AND speaker_after < next_after AND next_after <= 600)
);
INSERT INTO emergency_settings (id, call_after, speaker_after, next_after, quiet_from, quiet_to, voice, languages)
VALUES (1, 30, 60, 120, '22:00', '06:00', 'GENERATED', '{English}');

-- Wards whose speakers stay quiet at night. Emergency and intensive care are never quiet.
ALTER TABLE ward ADD COLUMN quiet_at_night boolean NOT NULL DEFAULT false;

-- A page to one doctor. A doctor who cannot come, or who does not answer in time, leads to a
-- new page for the next doctor (passed_to); the first page stays as it was, for the record.
CREATE TABLE emergency_page (
    id          uuid          PRIMARY KEY,
    case_id     uuid          REFERENCES er_case (id),
    doctor_id   uuid          NOT NULL REFERENCES doctor (id),
    place       varchar(60)   NOT NULL,
    summary     varchar(200)  NOT NULL,
    paged_by    uuid          NOT NULL,
    paged_at    timestamptz   NOT NULL,
    answer      varchar(6)    CHECK (answer IN ('COMING', 'CANT')),
    answered_at timestamptz,
    passed_to   uuid          REFERENCES emergency_page (id),
    passed_at   timestamptz,
    closed_at   timestamptz
);
CREATE INDEX emergency_page_doctor_idx ON emergency_page (doctor_id, paged_at DESC);
CREATE INDEX emergency_page_open_idx ON emergency_page (paged_at) WHERE answer IS NULL AND passed_to IS NULL AND closed_at IS NULL;

-- ---- Partners who bring people in -----------------------------------------------------

CREATE TABLE er_partner (
    id         uuid         PRIMARY KEY,
    name       varchar(120) NOT NULL,
    kind       varchar(120) NOT NULL,
    code       varchar(12)  NOT NULL UNIQUE,
    active     boolean      NOT NULL DEFAULT true,
    created_by uuid         NOT NULL,
    created_at timestamptz  NOT NULL
);

-- "Bringing someone in": sent from the partner's link, with no sign-in.
CREATE TABLE partner_notice (
    id          uuid         PRIMARY KEY,
    partner_id  uuid         NOT NULL REFERENCES er_partner (id),
    what        varchar(12)  NOT NULL CHECK (what IN ('ROAD_CRASH', 'FALL', 'FIRE', 'ASSAULT', 'OTHER')),
    reds        integer      NOT NULL CHECK (reds BETWEEN 0 AND 20),
    ambers      integer      NOT NULL CHECK (ambers BETWEEN 0 AND 20),
    greens      integer      NOT NULL CHECK (greens BETWEEN 0 AND 20),
    eta_minutes integer      NOT NULL CHECK (eta_minutes BETWEEN 0 AND 240),
    note        varchar(300),
    sent_at     timestamptz  NOT NULL,
    seen_by     uuid,
    seen_at     timestamptz,
    CHECK (reds + ambers + greens BETWEEN 1 AND 20)
);
CREATE INDEX partner_notice_sent_idx ON partner_notice (sent_at DESC);

-- ---- On the road -----------------------------------------------------------------------

-- The crew holding short of an unsafe scene, and calls for help.
CREATE TABLE job_scene (
    job_id     uuid         PRIMARY KEY REFERENCES ambulance_job (id),
    holding    boolean      NOT NULL,
    reason     varchar(200),
    held_at    timestamptz,
    cleared_at timestamptz,
    sos_at     timestamptz,
    sos_by     uuid,
    sos_seen_by uuid,
    sos_seen_at timestamptz
);

-- Other hospitals a van can take someone to. What they offer is written by the admin.
CREATE TABLE receiving_hospital (
    id         uuid         PRIMARY KEY,
    name       varchar(120) NOT NULL UNIQUE,
    phone      varchar(30),
    offers     varchar(300) NOT NULL,
    note       varchar(300),
    active     boolean      NOT NULL DEFAULT true,
    position   integer      NOT NULL
);

-- When the person's symptoms started, if the caller knows. For the look-back only.
ALTER TABLE ambulance_job ADD COLUMN symptoms_started_at timestamptz;

-- The team's notes when they look back at a job: what cost minutes, and what went right.
CREATE TABLE job_lesson (
    id          uuid         PRIMARY KEY,
    job_id      uuid         NOT NULL REFERENCES ambulance_job (id),
    kind        varchar(6)   NOT NULL CHECK (kind IN ('LOST', 'RIGHT')),
    minutes     integer      CHECK (minutes BETWEEN 0 AND 600),
    what        varchar(300) NOT NULL,
    action      varchar(200),
    done_by     uuid,
    done_at     timestamptz,
    written_by  uuid         NOT NULL,
    written_at  timestamptz  NOT NULL,
    CHECK (kind = 'LOST' OR minutes IS NULL)
);
CREATE INDEX job_lesson_job_idx ON job_lesson (job_id);
