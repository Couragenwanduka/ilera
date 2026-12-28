-- A third (or fourth) person asked into a live staff call. They ring like any call; they can
-- turn it down, and leaving does not end the call for the others.
CREATE TABLE call_guest (
    call_id     uuid         NOT NULL REFERENCES call (id),
    user_id     uuid         NOT NULL,
    invited_by  uuid         NOT NULL,
    invited_at  timestamptz  NOT NULL,
    status      varchar(10)  NOT NULL CHECK (status IN ('INVITED', 'JOINED', 'DECLINED', 'MISSED', 'LEFT')),
    joined_at   timestamptz,
    left_at     timestamptz,
    PRIMARY KEY (call_id, user_id)
);
CREATE INDEX call_guest_ringing_idx ON call_guest (user_id) WHERE status = 'INVITED';
