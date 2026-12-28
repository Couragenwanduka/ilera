-- Every text message Ìlera tried to send. No message body and no phone number: the body
-- can carry a visit time, and the number is in the encrypted record already. One row per
-- kind and reference, so a reminder or alert is never sent twice.
CREATE TABLE sms_message (
    id          uuid         PRIMARY KEY DEFAULT gen_random_uuid(),
    kind        varchar(30)  NOT NULL CHECK (kind IN ('VISIT_REMINDER', 'EMERGENCY_PAGE', 'CONSENT_ANSWER')),
    reference   uuid         NOT NULL,
    status      varchar(12)  NOT NULL CHECK (status IN ('SENT', 'FAILED', 'OFF', 'NO_NUMBER')),
    provider_id varchar(80),
    error       varchar(200),
    sent_at     timestamptz  NOT NULL,
    UNIQUE (kind, reference)
);
