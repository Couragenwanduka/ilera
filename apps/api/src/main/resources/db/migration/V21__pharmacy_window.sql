-- The pharmacy window's opening hours, set by a pharmacist, for the staff menu.
-- One row for the hospital. Closing before opening means it is open overnight.
CREATE TABLE pharmacy_window (
    id          smallint     PRIMARY KEY DEFAULT 1 CHECK (id = 1),
    place       varchar(80)  NOT NULL CHECK (length(btrim(place)) > 0),
    opens       time         NOT NULL,
    closes      time         NOT NULL CHECK (closes <> opens),
    night_cover varchar(120),
    set_by      uuid         NOT NULL,
    set_at      timestamptz  NOT NULL
);
