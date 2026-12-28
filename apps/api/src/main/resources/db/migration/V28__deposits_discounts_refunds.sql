-- Deposits, discounts and refunds, and ward nights charged each night.
-- Money is in kobo. Refunds are recorded here; the money goes back by hand (cash or a transfer).

-- A discount on one line, approved by the admin with a reason. amount_kobo is what is left to pay.
ALTER TABLE charge
    ADD COLUMN discount_kobo   bigint       NOT NULL DEFAULT 0 CHECK (discount_kobo >= 0),
    ADD COLUMN discount_reason varchar(160),
    ADD COLUMN discounted_by   uuid,
    ADD COLUMN discounted_at   timestamptz,
    ADD CONSTRAINT charge_discount_not_more CHECK (discount_kobo <= unit_kobo * quantity),
    ADD CONSTRAINT charge_discount_reason CHECK (discount_kobo = 0 OR discount_reason IS NOT NULL);

-- Paying lines from a deposit is a payment too, so every paid line has a receipt.
ALTER TABLE payment DROP CONSTRAINT payment_method_check;
ALTER TABLE payment ADD CONSTRAINT payment_method_check
    CHECK (method IN ('CASH', 'CARD_AT_DESK', 'TRANSFER_AT_DESK', 'PAYSTACK', 'DEPOSIT'));

CREATE SEQUENCE deposit_number_seq START 1;

-- Money taken before there is a bill, such as on admission. left_kobo goes down as lines are paid from it.
CREATE TABLE deposit (
    id          uuid        PRIMARY KEY,
    reference   varchar(12) NOT NULL UNIQUE DEFAULT ('DP-' || lpad(nextval('deposit_number_seq')::text, 5, '0')),
    patient_id  uuid        NOT NULL REFERENCES patients (id),
    amount_kobo bigint      NOT NULL CHECK (amount_kobo > 0),
    left_kobo   bigint      NOT NULL CHECK (left_kobo >= 0),
    method      varchar(16) NOT NULL CHECK (method IN ('CASH', 'CARD_AT_DESK', 'TRANSFER_AT_DESK')),
    taken_by    uuid        NOT NULL,
    taken_at    timestamptz NOT NULL,
    CHECK (left_kobo <= amount_kobo)
);
CREATE INDEX deposit_patient_idx ON deposit (patient_id, taken_at);

-- Which deposit paid for which payment, and how much.
CREATE TABLE deposit_use (
    deposit_id  uuid   NOT NULL REFERENCES deposit (id),
    payment_id  uuid   NOT NULL REFERENCES payment (id),
    amount_kobo bigint NOT NULL CHECK (amount_kobo > 0),
    PRIMARY KEY (deposit_id, payment_id)
);

CREATE SEQUENCE refund_number_seq START 1;

-- Money given back: from a payment (a cancelled line someone had paid for) or from what is left of a deposit.
CREATE TABLE refund (
    id          uuid         PRIMARY KEY,
    reference   varchar(12)  NOT NULL UNIQUE DEFAULT ('RF-' || lpad(nextval('refund_number_seq')::text, 5, '0')),
    patient_id  uuid         NOT NULL REFERENCES patients (id),
    payment_id  uuid         REFERENCES payment (id),
    deposit_id  uuid         REFERENCES deposit (id),
    amount_kobo bigint       NOT NULL CHECK (amount_kobo > 0),
    method      varchar(16)  NOT NULL CHECK (method IN ('CASH', 'TRANSFER_AT_DESK')),
    reason      varchar(300) NOT NULL,
    given_by    uuid         NOT NULL,
    given_at    timestamptz  NOT NULL,
    CHECK ((payment_id IS NULL) <> (deposit_id IS NULL))
);
CREATE INDEX refund_patient_idx ON refund (patient_id, given_at);
