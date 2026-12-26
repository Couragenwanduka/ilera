-- Phase 2: the NEWS2 early-warning score needs two readings the form did not ask for.
-- on_oxygen: is the patient breathing supplemental oxygen while the reading is taken.
-- consciousness: the ACVPU scale. NEW_CONFUSION is new or worse confusion.
-- The score itself is worked out from these columns when read, not stored.
ALTER TABLE vital_signs
    ADD COLUMN on_oxygen     boolean,
    ADD COLUMN consciousness varchar(20)
        CHECK (consciousness IN ('ALERT', 'NEW_CONFUSION', 'VOICE', 'PAIN', 'UNRESPONSIVE'));
