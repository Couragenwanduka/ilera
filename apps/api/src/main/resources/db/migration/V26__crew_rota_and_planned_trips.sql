-- Who works which shift, set by the admin a week or more ahead. No row means off that day.
-- DAY is 08:00 to 20:00; NIGHT is 20:00 to 08:00 the next morning, Lagos time.
CREATE TABLE crew_shift (
    staff_id uuid        NOT NULL REFERENCES staff (id),
    on_date  date        NOT NULL,
    shift    varchar(5)  NOT NULL CHECK (shift IN ('DAY', 'NIGHT')),
    set_by   uuid        NOT NULL,
    set_at   timestamptz NOT NULL,
    PRIMARY KEY (staff_id, on_date)
);

-- A planned (not emergency) trip, booked by the patient or family from the app.
-- The desk confirms it with a van. Nothing here is charged: trip fees are not set yet.
CREATE SEQUENCE ambulance_trip_number_seq START 1;

CREATE TABLE ambulance_trip (
    id            uuid         PRIMARY KEY,
    reference     varchar(12)  NOT NULL UNIQUE DEFAULT ('TRIP-' || lpad(nextval('ambulance_trip_number_seq')::text, 5, '0')),
    patient_id    uuid         NOT NULL REFERENCES patients (id),
    booked_by     uuid         NOT NULL,
    kind          varchar(8)   NOT NULL CHECK (kind IN ('HOME', 'TRANSFER', 'TEST')),
    pickup_at     timestamptz  NOT NULL,
    from_place    varchar(300) NOT NULL,
    to_place      varchar(300) NOT NULL,
    and_back      boolean      NOT NULL DEFAULT false,
    needs         varchar(300),
    status        varchar(10)  NOT NULL CHECK (status IN ('REQUESTED', 'CONFIRMED', 'DONE', 'CANCELLED')),
    ambulance_id  uuid         REFERENCES ambulance (id),
    confirmed_by  uuid,
    confirmed_at  timestamptz,
    done_at       timestamptz,
    cancelled_by  uuid,
    cancelled_at  timestamptz,
    cancel_reason varchar(300),
    created_at    timestamptz  NOT NULL,
    CONSTRAINT trip_van_when_confirmed CHECK (status NOT IN ('CONFIRMED', 'DONE') OR ambulance_id IS NOT NULL),
    CONSTRAINT trip_reason_when_cancelled CHECK (status <> 'CANCELLED' OR cancel_reason IS NOT NULL)
);
CREATE INDEX ambulance_trip_pickup_idx ON ambulance_trip (status, pickup_at);
