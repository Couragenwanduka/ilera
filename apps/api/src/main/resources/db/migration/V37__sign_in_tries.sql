-- Wrong sign-ins by address, so the slowdown holds across API instances and restarts.
-- Rows that have been quiet for the whole window are removed every 15 minutes.
CREATE TABLE sign_in_try (
    address      varchar(64) PRIMARY KEY,
    wrong        integer     NOT NULL CHECK (wrong > 0),
    last_at      timestamptz NOT NULL,
    next_allowed timestamptz NOT NULL
);
