-- A photo or PDF sent with a message. Kept with the message, as sent: nobody edits or deletes one.
-- The type is read from the file's first bytes, not from what the browser says it is.
CREATE TABLE message_attachment (
    id          uuid          PRIMARY KEY,
    message_id  bigint        NOT NULL UNIQUE REFERENCES message (id),
    name        varchar(120)  NOT NULL,
    mime        varchar(40)   NOT NULL CHECK (mime IN ('image/jpeg', 'image/png', 'image/webp', 'application/pdf')),
    size_bytes  integer       NOT NULL CHECK (size_bytes BETWEEN 1 AND 5242880),
    sha256      varchar(64)   NOT NULL,
    bytes       bytea         NOT NULL
);

CREATE FUNCTION message_attachment_append_only() RETURNS trigger AS $$
BEGIN
    RAISE EXCEPTION 'message_attachment is append-only';
END;
$$ LANGUAGE plpgsql;
CREATE TRIGGER message_attachment_no_change BEFORE UPDATE OR DELETE ON message_attachment
    FOR EACH ROW EXECUTE FUNCTION message_attachment_append_only();
