-- The doctor's side of a patient: visit notes, referrals to another clinic, and time off.

-- One note per visit, written by the doctor who saw the patient. Saved as a draft while the
-- patient is with the doctor, and locked once the visit is finished.
-- notes are for the care team; plain_words is what the patient reads in the app.
CREATE TABLE visit_note (
    visit_id    uuid         PRIMARY KEY REFERENCES visit (id) ON DELETE CASCADE,
    notes       text,
    diagnosis   varchar(200),
    plain_words text,
    follow_up   varchar(10)  NOT NULL DEFAULT 'NONE'
                CHECK (follow_up IN ('NONE', 'WEEKS_2', 'WEEKS_4', 'MONTHS_3')),
    written_by  uuid         NOT NULL REFERENCES doctor (id),
    saved_at    timestamptz  NOT NULL
);

-- A doctor sends a patient to another clinic (a department, by name, as doctors store it).
-- SENT → ACCEPTED (a doctor there says yes) → BOOKED (an appointment exists) → SEEN (letter back).
-- Or DECLINED by the clinic, or CANCELLED by the sender before it is booked.
CREATE TABLE referral (
    id             uuid         PRIMARY KEY,
    patient_id     uuid         NOT NULL REFERENCES patients (id),
    from_doctor    uuid         NOT NULL REFERENCES doctor (id),
    to_department  varchar(255) NOT NULL,
    reason         varchar(300) NOT NULL,
    urgent         boolean      NOT NULL,
    status         varchar(10)  NOT NULL
                   CHECK (status IN ('SENT', 'ACCEPTED', 'BOOKED', 'SEEN', 'DECLINED', 'CANCELLED')),
    sent_at        timestamptz  NOT NULL,
    answered_by    uuid         REFERENCES doctor (id),
    answered_at    timestamptz,
    decline_reason varchar(300),
    appointment_id uuid         REFERENCES appointment (id),
    letter         text,
    letter_at      timestamptz
);
CREATE INDEX referral_from_idx ON referral (from_doctor, sent_at DESC);
CREATE INDEX referral_to_idx   ON referral (to_department, status);

-- Time a doctor is away. Patients cannot book into it.
CREATE TABLE doctor_time_off (
    id         uuid         PRIMARY KEY,
    doctor_id  uuid         NOT NULL REFERENCES doctor (id) ON DELETE CASCADE,
    day        date         NOT NULL,
    starts     time(0)      NOT NULL,
    ends       time(0)      NOT NULL,
    reason     varchar(60)  NOT NULL,
    created_at timestamptz  NOT NULL DEFAULT now(),
    CHECK (ends > starts)
);
CREATE INDEX doctor_time_off_idx ON doctor_time_off (doctor_id, day);
