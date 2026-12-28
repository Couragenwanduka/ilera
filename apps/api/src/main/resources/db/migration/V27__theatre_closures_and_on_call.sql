-- A theatre (or every theatre, theatre_id null) closed for a while: cleaning, repairs, a holiday.
-- Booking times skip it, and a booking inside it is refused.
CREATE TABLE theatre_closure (
    id         uuid         PRIMARY KEY,
    theatre_id uuid         REFERENCES theatre (id),
    from_at    timestamptz  NOT NULL,
    to_at      timestamptz  NOT NULL,
    reason     varchar(160) NOT NULL,
    set_by     uuid         NOT NULL,
    set_at     timestamptz  NOT NULL,
    CHECK (to_at > from_at)
);
CREATE INDEX theatre_closure_to_idx ON theatre_closure (to_at);

-- The doctor on call at night: from 18:00 on on_date to 08:00 the next morning, Lagos time.
-- Stepping up in an emergency turns to them when no doctor is working.
CREATE TABLE doctor_on_call (
    on_date   date        NOT NULL,
    doctor_id uuid        NOT NULL REFERENCES doctor (id),
    set_by    uuid        NOT NULL,
    set_at    timestamptz NOT NULL,
    PRIMARY KEY (on_date, doctor_id)
);
