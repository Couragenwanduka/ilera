-- Recording a death and releasing the body to the family.
-- The doctor writes the cause in their own words; Ìlera never suggests one.
-- The body is never held for a bill: nothing here looks at money before release.

ALTER TABLE patients ADD COLUMN died_at timestamptz;

CREATE SEQUENCE death_number_seq START 1;

CREATE TABLE death_record (
    id              uuid          PRIMARY KEY,
    reference       varchar(12)   NOT NULL UNIQUE DEFAULT 'DR-' || lpad(nextval('death_number_seq')::text, 5, '0'),
    -- Someone who died in emergency before their record was found has only the case, until it is linked.
    patient_id      uuid          UNIQUE REFERENCES patients (id),
    er_case_id      uuid          UNIQUE REFERENCES er_case (id),
    admission_id    uuid          REFERENCES admission (id),
    died_at         timestamptz   NOT NULL,
    confirmed_by    uuid          NOT NULL REFERENCES doctor (id),
    -- The second person who checked: a nurse or another doctor.
    checked_with    uuid          NOT NULL,
    cause           varchar(1000) NOT NULL CHECK (length(btrim(cause)) > 0),
    needs_police    boolean       NOT NULL,
    family_told_at  timestamptz   NOT NULL,
    family_told_how varchar(10)   NOT NULL CHECK (family_told_how IN ('IN_PERSON', 'CALL')),
    family_told_who varchar(160)  NOT NULL,
    burial_today    boolean       NOT NULL DEFAULT false,
    signed_at       timestamptz   NOT NULL,
    -- When the body went to the mortuary.
    mortuary_at     timestamptz,
    police_cleared_at  timestamptz,
    police_cleared_by  uuid,
    police_reference   varchar(60),
    CONSTRAINT death_patient_or_case CHECK (patient_id IS NOT NULL OR er_case_id IS NOT NULL),
    CONSTRAINT death_checked_by_another CHECK (checked_with <> confirmed_by),
    CONSTRAINT death_police_cleared CHECK ((police_cleared_at IS NULL) = (police_cleared_by IS NULL)),
    CONSTRAINT death_told_after CHECK (family_told_at >= died_at)
);
CREATE INDEX death_record_signed_idx ON death_record (signed_at DESC);

-- Releasing the body. Only what kind of ID was seen is kept, never its number.
CREATE TABLE body_release (
    death_id       uuid         PRIMARY KEY REFERENCES death_record (id),
    kin_name       varchar(160),
    kin_relation   varchar(60),
    id_kind        varchar(12)  CHECK (id_kind IN ('NIN', 'PASSPORT', 'DRIVERS', 'VOTERS', 'OTHER')),
    id_checked_by  uuid,
    id_checked_at  timestamptz,
    form_signed_at timestamptz,
    form_witness   uuid,
    bill_talk      varchar(10)  NOT NULL DEFAULT 'AFTER' CHECK (bill_talk IN ('AFTER', 'PLAN', 'WAIVE_ASK')),
    released_to    varchar(160),
    released_by    uuid,
    released_at    timestamptz,
    CONSTRAINT release_id_together CHECK ((id_checked_at IS NULL) = (id_kind IS NULL) AND (id_checked_at IS NULL) = (kin_name IS NULL)),
    CONSTRAINT release_after_steps CHECK (released_at IS NULL OR (id_checked_at IS NOT NULL AND form_signed_at IS NOT NULL))
);

-- What they had with them, counted by two staff, handed over at release.
CREATE TABLE death_belonging (
    id          uuid         PRIMARY KEY,
    death_id    uuid         NOT NULL REFERENCES death_record (id),
    item        varchar(160) NOT NULL,
    counted_by  uuid         NOT NULL,
    second_by   uuid         NOT NULL,
    counted_at  timestamptz  NOT NULL,
    CONSTRAINT belonging_two_people CHECK (counted_by <> second_by)
);

-- Once a death is signed, the record is read only: nothing new is booked, ordered, charged or sent.
CREATE FUNCTION refuse_after_death() RETURNS trigger AS $$
BEGIN
    IF NEW.patient_id IS NOT NULL AND EXISTS (SELECT 1 FROM patients WHERE id = NEW.patient_id AND died_at IS NOT NULL) THEN
        RAISE EXCEPTION 'PATIENT_DIED' USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER appointment_after_death     BEFORE INSERT ON appointment     FOR EACH ROW EXECUTE FUNCTION refuse_after_death();
CREATE TRIGGER visit_after_death           BEFORE INSERT ON visit           FOR EACH ROW EXECUTE FUNCTION refuse_after_death();
CREATE TRIGGER vital_signs_after_death     BEFORE INSERT ON vital_signs     FOR EACH ROW EXECUTE FUNCTION refuse_after_death();
CREATE TRIGGER lab_order_after_death       BEFORE INSERT ON lab_order       FOR EACH ROW EXECUTE FUNCTION refuse_after_death();
CREATE TRIGGER prescription_after_death    BEFORE INSERT ON prescription    FOR EACH ROW EXECUTE FUNCTION refuse_after_death();
CREATE TRIGGER admission_after_death       BEFORE INSERT ON admission       FOR EACH ROW EXECUTE FUNCTION refuse_after_death();
CREATE TRIGGER surgery_after_death         BEFORE INSERT ON surgery         FOR EACH ROW EXECUTE FUNCTION refuse_after_death();
CREATE TRIGGER patient_allergy_after_death BEFORE INSERT ON patient_allergy FOR EACH ROW EXECUTE FUNCTION refuse_after_death();
CREATE TRIGGER referral_after_death        BEFORE INSERT ON referral        FOR EACH ROW EXECUTE FUNCTION refuse_after_death();
CREATE TRIGGER charge_after_death          BEFORE INSERT ON charge          FOR EACH ROW EXECUTE FUNCTION refuse_after_death();
CREATE TRIGGER er_case_after_death         BEFORE INSERT ON er_case         FOR EACH ROW EXECUTE FUNCTION refuse_after_death();

-- No new messages in a conversation with someone who has died.
CREATE FUNCTION refuse_message_after_death() RETURNS trigger AS $$
BEGIN
    IF EXISTS (SELECT 1 FROM conversation_member m JOIN patients p ON p.id = m.user_id
               WHERE m.conversation_id = NEW.conversation_id AND p.died_at IS NOT NULL) THEN
        RAISE EXCEPTION 'PATIENT_DIED' USING ERRCODE = 'check_violation';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER message_after_death BEFORE INSERT ON message FOR EACH ROW EXECUTE FUNCTION refuse_message_after_death();
