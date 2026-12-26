-- Phase 3: every prediction is logged, then compared with what happened.
--
-- One row per model, subject and day. inputs and output hold ids and numbers only, never names
-- or contact details. The prediction itself can never change: only the outcome columns are
-- filled in later. mode SHADOW means staff never saw it (a model being tried out quietly).
CREATE TABLE prediction (
    id            bigserial    PRIMARY KEY,
    model         varchar(40)  NOT NULL,
    version       varchar(20)  NOT NULL,
    mode          varchar(10)  NOT NULL CHECK (mode IN ('LIVE', 'SHADOW')),
    subject_type  varchar(20)  NOT NULL CHECK (subject_type IN ('VITALS', 'APPOINTMENT', 'WARD_NIGHT', 'MEDICINE')),
    subject_id    uuid         NOT NULL,
    target_date   date,
    made_on       date         NOT NULL,
    made_at       timestamptz  NOT NULL,
    score         numeric(12, 4),
    inputs        jsonb        NOT NULL,
    output        jsonb        NOT NULL,
    outcome       numeric(12, 4),
    outcome_note  varchar(40),
    outcome_at    timestamptz,
    CONSTRAINT prediction_outcome_together CHECK ((outcome_at IS NULL) = (outcome_note IS NULL))
);
CREATE UNIQUE INDEX prediction_once_a_day
    ON prediction (model, version, subject_type, subject_id, COALESCE(target_date, '1970-01-01'), made_on);
CREATE INDEX prediction_open_idx ON prediction (model, made_on) WHERE outcome_at IS NULL;

CREATE FUNCTION prediction_keep() RETURNS trigger AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        RAISE EXCEPTION 'prediction rows are kept';
    END IF;
    IF OLD.outcome_at IS NOT NULL THEN
        RAISE EXCEPTION 'a prediction''s outcome is set once';
    END IF;
    IF (NEW.model, NEW.version, NEW.mode, NEW.subject_type, NEW.subject_id, NEW.target_date, NEW.made_on,
        NEW.made_at, NEW.score, NEW.inputs, NEW.output)
       IS DISTINCT FROM
       (OLD.model, OLD.version, OLD.mode, OLD.subject_type, OLD.subject_id, OLD.target_date, OLD.made_on,
        OLD.made_at, OLD.score, OLD.inputs, OLD.output) THEN
        RAISE EXCEPTION 'only a prediction''s outcome can be filled in';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER prediction_keep BEFORE UPDATE OR DELETE ON prediction
    FOR EACH ROW EXECUTE FUNCTION prediction_keep();

-- Phase 3: the de-identified copy that model training reads. Rebuilt in full from the live
-- tables, so a patient who withdraws consent is gone after the next rebuild.
--   * Only patients whose latest MODEL_TRAINING answer is yes.
--   * pid: a keyed hash of the patient id; the key (RESEARCH_SECRET) never enters this schema.
--   * No names, contacts, addresses, free text or hospital numbers. Ages in 5-year bands.
--   * Dates moved by a fixed number of whole weeks per patient (so weekdays survive).
CREATE SCHEMA IF NOT EXISTS research;

CREATE TABLE research.build (
    id          bigserial   PRIMARY KEY,
    built_at    timestamptz NOT NULL,
    built_by    uuid,
    patients    integer     NOT NULL,
    left_out    integer     NOT NULL
);

CREATE TABLE research.patient (
    pid       varchar(24) PRIMARY KEY,
    age_band  varchar(8),
    gender    varchar(10) NOT NULL
);

CREATE TABLE research.appointment (
    pid           varchar(24) NOT NULL REFERENCES research.patient (pid) ON DELETE CASCADE,
    day           date        NOT NULL,
    weekday       smallint    NOT NULL,
    hour          smallint    NOT NULL,
    lead_days     integer,
    specialty     varchar(60),
    status        varchar(12) NOT NULL
);

CREATE TABLE research.vitals (
    pid          varchar(24) NOT NULL REFERENCES research.patient (pid) ON DELETE CASCADE,
    taken_on     date        NOT NULL,
    hour         smallint    NOT NULL,
    systolic     integer,
    diastolic    integer,
    pulse        integer,
    temperature  numeric(4, 1),
    spo2         integer,
    resp_rate    integer,
    on_oxygen    boolean,
    consciousness varchar(20),
    news2        integer,
    admitted_within_2_days boolean NOT NULL
);

CREATE TABLE research.stay (
    pid          varchar(24) NOT NULL REFERENCES research.patient (pid) ON DELETE CASCADE,
    ward         varchar(10) NOT NULL,
    admitted_on  date        NOT NULL,
    nights       integer,
    expected_nights integer,
    status       varchar(12) NOT NULL
);
