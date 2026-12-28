-- What a family link lets the other person do. The person acted for sets these; all start on,
-- as before. Results, notes and consents stay with the patient whatever these say.
ALTER TABLE family_link
    ADD COLUMN can_visits    boolean NOT NULL DEFAULT true,
    ADD COLUMN can_bill      boolean NOT NULL DEFAULT true,
    ADD COLUMN can_stay      boolean NOT NULL DEFAULT true,
    ADD COLUMN can_ambulance boolean NOT NULL DEFAULT true,
    ADD COLUMN access_changed_at timestamptz;
