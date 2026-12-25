-- Emergency ambulances: the vans, who rides in each, the jobs, and what happened on each job.
-- Emergency jobs never wait for money: nothing here touches the bill.

CREATE TABLE ambulance (
    id        uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
    call_sign varchar(12) NOT NULL UNIQUE,
    state     varchar(10) NOT NULL DEFAULT 'AVAILABLE' CHECK (state IN ('AVAILABLE', 'ON_JOB', 'CLEANING', 'OFF_ROAD')),
    note      varchar(160),
    position  integer     NOT NULL
);

INSERT INTO ambulance (call_sign, position) VALUES ('AMB-1', 1), ('AMB-2', 2), ('AMB-3', 3), ('AMB-4', 4);

-- Which van a crew member rides in. One van per person.
CREATE TABLE ambulance_crew (
    staff_id     uuid PRIMARY KEY REFERENCES staff (id),
    ambulance_id uuid NOT NULL REFERENCES ambulance (id)
);

CREATE SEQUENCE ambulance_job_number_seq START 1;

CREATE TABLE ambulance_job (
    id                  uuid         PRIMARY KEY DEFAULT gen_random_uuid(),
    reference           varchar(12)  NOT NULL UNIQUE DEFAULT 'JOB-' || lpad(nextval('ambulance_job_number_seq')::text, 5, '0'),
    source              varchar(6)   NOT NULL CHECK (source IN ('CALL', 'APP')),
    -- Set by the nurse. A request from the app has none until a nurse triages it.
    priority            varchar(6)   CHECK (priority IN ('RED', 'AMBER', 'GREEN')),
    status              varchar(14)  NOT NULL CHECK (status IN ('NEW', 'DISPATCHED', 'ON_SCENE', 'TRANSPORTING',
                                         'AT_HOSPITAL', 'CLOSED', 'CANCELLED', 'PASSED_ON')),
    complaint           varchar(160) NOT NULL,
    patient_id          uuid         REFERENCES patients (id),
    -- When the patient is not known yet: "Man, about 70".
    patient_description varchar(120),
    caller_name         varchar(120),
    caller_phone        varchar(30),
    location_text       varchar(300) NOT NULL,
    latitude            double precision CHECK (latitude BETWEEN -90 AND 90),
    longitude           double precision CHECK (longitude BETWEEN -180 AND 180),
    destination         varchar(160) NOT NULL DEFAULT 'This hospital',
    ambulance_id        uuid         REFERENCES ambulance (id),
    taken_by            uuid,
    created_at          timestamptz  NOT NULL,
    dispatched_at       timestamptz,
    on_scene_at         timestamptz,
    transporting_at     timestamptz,
    at_hospital_at      timestamptz,
    closed_at           timestamptz,
    close_reason        varchar(300),
    handover_mechanism  varchar(500),
    handover_injuries   varchar(500),
    handover_signs      varchar(500),
    handover_treatment  varchar(500),
    accepted_by         uuid,
    CONSTRAINT job_van_when_sent CHECK (status IN ('NEW', 'CANCELLED', 'PASSED_ON') OR ambulance_id IS NOT NULL),
    CONSTRAINT job_handover_at_door CHECK (status NOT IN ('AT_HOSPITAL', 'CLOSED') OR (handover_mechanism IS NOT NULL
        AND handover_injuries IS NOT NULL AND handover_signs IS NOT NULL AND handover_treatment IS NOT NULL)),
    CONSTRAINT job_closed_accepted CHECK (status <> 'CLOSED' OR accepted_by IS NOT NULL),
    CONSTRAINT job_reason_when_stopped CHECK (status NOT IN ('CANCELLED', 'PASSED_ON') OR close_reason IS NOT NULL)
);
-- A van is on one job at a time.
CREATE UNIQUE INDEX ambulance_job_one_per_van ON ambulance_job (ambulance_id)
    WHERE status IN ('DISPATCHED', 'ON_SCENE', 'TRANSPORTING', 'AT_HOSPITAL');
-- A patient asking twice from the app gets the same job.
CREATE UNIQUE INDEX ambulance_job_one_app_request ON ambulance_job (patient_id)
    WHERE source = 'APP' AND status IN ('NEW', 'DISPATCHED', 'ON_SCENE', 'TRANSPORTING');
CREATE INDEX ambulance_job_status_idx ON ambulance_job (status, created_at);

-- What happened on a job, in order: status changes, what the crew did, readings, notes. Append-only.
CREATE TABLE ambulance_job_event (
    id        bigserial    PRIMARY KEY,
    job_id    uuid         NOT NULL REFERENCES ambulance_job (id),
    at        timestamptz  NOT NULL,
    by_staff  uuid,
    kind      varchar(8)   NOT NULL CHECK (kind IN ('STATUS', 'ACTION', 'VITALS', 'NOTE')),
    text      varchar(300) NOT NULL,
    pulse     integer      CHECK (pulse BETWEEN 0 AND 300),
    bp_sys    integer      CHECK (bp_sys BETWEEN 0 AND 300),
    bp_dia    integer      CHECK (bp_dia BETWEEN 0 AND 250),
    spo2      integer      CHECK (spo2 BETWEEN 0 AND 100),
    resp_rate integer      CHECK (resp_rate BETWEEN 0 AND 80)
);
CREATE INDEX ambulance_job_event_job_idx ON ambulance_job_event (job_id, id);

CREATE FUNCTION ambulance_job_event_append_only() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'ambulance_job_event is append-only';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER ambulance_job_event_no_change BEFORE UPDATE OR DELETE ON ambulance_job_event
    FOR EACH ROW EXECUTE FUNCTION ambulance_job_event_append_only();
