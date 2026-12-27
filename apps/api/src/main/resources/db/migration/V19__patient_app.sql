-- The patient app: family access, my medicine times and doses, profile choices, and
-- consent for a procedure signed by the patient on their own phone.

-- One person acting for another: booking visits, seeing the bill and paying it, following a
-- stay or an ambulance. Not results, notes or consents: those stay with the patient.
-- The member says yes from their own account, or the desk confirms it in person
-- (a young child, or someone who cannot use the app), with a note of why.
CREATE TABLE family_link (
    id            uuid         PRIMARY KEY,
    holder_id     uuid         NOT NULL REFERENCES patients (id),
    member_id     uuid         NOT NULL REFERENCES patients (id),
    relation      varchar(40)  NOT NULL,
    status        varchar(10)  NOT NULL CHECK (status IN ('ASKED', 'ACTIVE', 'DECLINED', 'ENDED')),
    asked_at      timestamptz  NOT NULL,
    answered_at   timestamptz,
    -- Who said yes: the member, or a desk admin with a note.
    confirmed_by  uuid,
    desk_note     varchar(200),
    ended_at      timestamptz,
    ended_by      uuid,
    CONSTRAINT family_not_self CHECK (holder_id <> member_id),
    CONSTRAINT family_desk_note CHECK (confirmed_by IS NULL OR confirmed_by = member_id OR desk_note IS NOT NULL)
);
CREATE UNIQUE INDEX family_link_open ON family_link (holder_id, member_id) WHERE status IN ('ASKED', 'ACTIVE');
CREATE INDEX family_link_member ON family_link (member_id, status);

-- When the patient wants to be reminded of a medicine. They set the times; Ìlera does not
-- read them out of the doctor's directions.
CREATE TABLE medicine_reminder (
    item_id    uuid         NOT NULL REFERENCES prescription_item (id),
    at_time    time(0)      NOT NULL,
    patient_id uuid         NOT NULL REFERENCES patients (id),
    PRIMARY KEY (item_id, at_time)
);

-- A dose the patient says they took.
CREATE TABLE dose_taken (
    item_id    uuid         NOT NULL REFERENCES prescription_item (id),
    day        date         NOT NULL,
    at_time    time(0)      NOT NULL,
    patient_id uuid         NOT NULL REFERENCES patients (id),
    marked_at  timestamptz  NOT NULL,
    PRIMARY KEY (item_id, day, at_time)
);

-- Profile choices. The language is stored only: medical text is shown in English until a
-- checked translation exists.
CREATE TABLE patient_preference (
    patient_id uuid        PRIMARY KEY REFERENCES patients (id),
    language   varchar(20) NOT NULL DEFAULT 'English',
    hmo        varchar(80),
    updated_at timestamptz NOT NULL
);

-- What the surgeon explains before a procedure, and the patient's own signature.
CREATE TABLE procedure_consent (
    surgery_id   uuid          PRIMARY KEY REFERENCES surgery (id),
    what_happens varchar(600)  NOT NULL,
    why          varchar(600)  NOT NULL,
    risks        varchar(600)  NOT NULL,
    if_no        varchar(600)  NOT NULL,
    written_by   uuid          NOT NULL REFERENCES doctor (id),
    written_at   timestamptz   NOT NULL,
    -- The nurse who is with the patient while they read it.
    with_nurse   uuid,
    with_at      timestamptz,
    signed_at    timestamptz,
    questions    varchar(500),
    asked_at     timestamptz,
    CONSTRAINT consent_signed_with_nurse CHECK (signed_at IS NULL OR with_nurse IS NOT NULL)
);

CREATE TRIGGER medicine_reminder_after_death BEFORE INSERT ON medicine_reminder FOR EACH ROW EXECUTE FUNCTION refuse_after_death();
CREATE TRIGGER dose_taken_after_death        BEFORE INSERT ON dose_taken        FOR EACH ROW EXECUTE FUNCTION refuse_after_death();
