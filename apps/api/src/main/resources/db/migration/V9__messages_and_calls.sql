-- Messages between two people, voice and video calls, and the online-visit waiting room.
-- People live in several tables (doctor, staff, patients), so member ids are plain uuids;
-- the API checks who may talk to whom.

-- One conversation per pair of people. pair_key is the two ids, sorted, so a second
-- "message Funke" opens the same thread instead of a new one.
CREATE TABLE conversation (
    id              uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
    kind            varchar(10) NOT NULL CHECK (kind IN ('STAFF', 'PATIENT')),
    pair_key        varchar(80) NOT NULL UNIQUE,
    created_at      timestamptz NOT NULL DEFAULT now(),
    last_message_at timestamptz
);

CREATE TABLE conversation_member (
    conversation_id uuid        NOT NULL REFERENCES conversation (id),
    user_id         uuid        NOT NULL,
    last_read_at    timestamptz,
    PRIMARY KEY (conversation_id, user_id)
);
CREATE INDEX conversation_member_user ON conversation_member (user_id);

-- Messages are part of the record of care: nobody edits or deletes one.
CREATE TABLE message (
    id              bigserial   PRIMARY KEY,
    conversation_id uuid        NOT NULL REFERENCES conversation (id),
    sender_id       uuid        NOT NULL,
    body            text        NOT NULL CHECK (length(btrim(body)) BETWEEN 1 AND 4000),
    sent_at         timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX message_by_conversation ON message (conversation_id, id);

CREATE FUNCTION message_append_only() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'message is append-only';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER message_no_change BEFORE UPDATE OR DELETE ON message
    FOR EACH ROW EXECUTE FUNCTION message_append_only();

-- A call belongs to a staff conversation or to an online visit, never both.
-- Calls are not recorded: this row holds only who, when and how long.
CREATE TABLE call (
    id              uuid        PRIMARY KEY DEFAULT gen_random_uuid(),
    conversation_id uuid        REFERENCES conversation (id),
    appointment_id  uuid        REFERENCES appointment (id),
    video           boolean     NOT NULL,
    started_by      uuid        NOT NULL,
    status          varchar(10) NOT NULL CHECK (status IN ('RINGING', 'LIVE', 'ENDED', 'MISSED', 'DECLINED')),
    created_at      timestamptz NOT NULL DEFAULT now(),
    answered_at     timestamptz,
    ended_at        timestamptz,
    ended_by        uuid,
    CHECK ((conversation_id IS NULL) <> (appointment_id IS NULL)),
    CHECK (status NOT IN ('LIVE', 'ENDED') OR answered_at IS NOT NULL),
    CHECK (status IN ('RINGING', 'LIVE') OR ended_at IS NOT NULL)
);
CREATE UNIQUE INDEX call_one_open_per_conversation ON call (conversation_id) WHERE status IN ('RINGING', 'LIVE');
CREATE UNIQUE INDEX call_one_open_per_visit ON call (appointment_id) WHERE status IN ('RINGING', 'LIVE');
CREATE INDEX call_by_conversation ON call (conversation_id, created_at);

-- The patient is in the online-visit waiting room while their phone keeps checking in.
CREATE TABLE online_wait (
    appointment_id uuid        PRIMARY KEY REFERENCES appointment (id),
    last_seen      timestamptz NOT NULL
);
