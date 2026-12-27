-- On the visit day the patient can say they are on the way, running late, or can't come.
-- No location is ever stored: only what the patient chose to say, and how many minutes away
-- they think they are. Rows from earlier days are deleted within the hour.
CREATE TABLE visit_day_reply (
    appointment_id uuid        PRIMARY KEY REFERENCES appointment (id) ON DELETE CASCADE,
    status         varchar(8)  NOT NULL CHECK (status IN ('ON_WAY', 'LATE', 'CANT')),
    minutes_away   integer     CHECK (minutes_away BETWEEN 0 AND 600),
    updated_at     timestamptz NOT NULL,
    CHECK (status = 'CANT' OR minutes_away IS NOT NULL)
);
