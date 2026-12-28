-- A patient's questions to the surgeon before signing a consent, each with the surgeon's
-- answer. Neither can be changed once written. The old single question moves across.
CREATE TABLE consent_question (
    id           uuid          PRIMARY KEY,
    surgery_id   uuid          NOT NULL REFERENCES procedure_consent (surgery_id),
    text         varchar(500)  NOT NULL,
    asked_at     timestamptz   NOT NULL,
    answer       varchar(600),
    answered_by  uuid          REFERENCES doctor (id),
    answered_at  timestamptz,
    CONSTRAINT consent_answer_whole CHECK ((answer IS NULL) = (answered_by IS NULL) AND (answer IS NULL) = (answered_at IS NULL))
);
CREATE INDEX consent_question_surgery_idx ON consent_question (surgery_id, asked_at);

INSERT INTO consent_question (id, surgery_id, text, asked_at)
SELECT gen_random_uuid(), surgery_id, questions, coalesce(asked_at, written_at) FROM procedure_consent WHERE questions IS NOT NULL;

CREATE FUNCTION consent_question_keep() RETURNS trigger AS $$
BEGIN
    IF OLD.text <> NEW.text OR OLD.surgery_id <> NEW.surgery_id OR OLD.asked_at <> NEW.asked_at
       OR (OLD.answer IS NOT NULL AND (NEW.answer IS DISTINCT FROM OLD.answer OR NEW.answered_by IS DISTINCT FROM OLD.answered_by
           OR NEW.answered_at IS DISTINCT FROM OLD.answered_at)) THEN
        RAISE EXCEPTION 'A consent question and its answer are kept as written';
    END IF;
    RETURN NEW;
END $$ LANGUAGE plpgsql;
CREATE TRIGGER consent_question_keep BEFORE UPDATE ON consent_question FOR EACH ROW EXECUTE FUNCTION consent_question_keep();
CREATE FUNCTION consent_question_no_delete() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'A consent question and its answer are kept as written';
END $$ LANGUAGE plpgsql;
CREATE TRIGGER consent_question_no_delete BEFORE DELETE ON consent_question FOR EACH ROW EXECUTE FUNCTION consent_question_no_delete();
