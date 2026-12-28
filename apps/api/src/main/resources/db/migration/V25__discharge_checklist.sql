-- What the doctor confirmed before the patient went home. Kept with the stay.
ALTER TABLE admission
    ADD COLUMN discharge_meds      varchar(12) CHECK (discharge_meds IN ('AT_PHARMACY', 'NONE')),
    ADD COLUMN discharge_follow_up varchar(12) CHECK (discharge_follow_up IN ('BOOKED', 'NOT_NEEDED')),
    ADD COLUMN discharge_home      varchar(12) CHECK (discharge_home IN ('FAMILY', 'TRANSPORT', 'OWN_WAY'));
