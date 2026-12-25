-- The schema as Hibernate built it before Flyway took over (March 2026).
-- Databases that already have these tables are marked as version 1 and skip this file.

CREATE TABLE admin (
    id                  uuid         PRIMARY KEY,
    email               varchar(255) NOT NULL,
    email_hash          varchar(255) NOT NULL UNIQUE,
    first_name          varchar(255) NOT NULL,
    iv                  varchar(255) NOT NULL,
    last_name           varchar(255) NOT NULL,
    password            varchar(255) NOT NULL,
    phone_number        varchar(255) NOT NULL,
    profile_picture_url varchar(255)
);

CREATE TABLE department (
    id              uuid         PRIMARY KEY,
    code            varchar(255) NOT NULL,
    department_head varchar(255) NOT NULL,
    description     varchar(255) NOT NULL,
    email           varchar(255) NOT NULL,
    location        varchar(255) NOT NULL,
    name            varchar(255) NOT NULL,
    phone_number    varchar(255) NOT NULL
);

CREATE TABLE doctor (
    id                  uuid         PRIMARY KEY,
    address             varchar(255) NOT NULL,
    date_of_birth       date         NOT NULL,
    department          varchar(255) NOT NULL,
    email               varchar(255) NOT NULL UNIQUE,
    email_hash          varchar(255) UNIQUE,
    end_time            time(0)      NOT NULL,
    first_name          varchar(255) NOT NULL,
    gender              varchar(255) NOT NULL,
    graduation_year     integer      NOT NULL,
    is_available        boolean,
    iv                  varchar(255) NOT NULL,
    joining_date        date         NOT NULL,
    last_name           varchar(255) NOT NULL,
    license_number      varchar(255) NOT NULL,
    license_number_hash varchar(255) UNIQUE,
    password            varchar(255) NOT NULL,
    phone_number        varchar(255) NOT NULL,
    profile_picture_url varchar(255),
    qualifications      varchar(255) NOT NULL,
    specialization      varchar(255) NOT NULL,
    start_time          time(0)      NOT NULL
);

CREATE TABLE patients (
    id                             uuid         PRIMARY KEY,
    address                        varchar(255) NOT NULL,
    date_of_birth                  date         NOT NULL,
    email                          varchar(255) NOT NULL UNIQUE,
    emergency_contact_name         varchar(255) NOT NULL,
    emergency_contact_phone        varchar(255) NOT NULL,
    emergency_contact_relationship varchar(255) NOT NULL,
    first_name                     varchar(255) NOT NULL,
    gender                         varchar(255) NOT NULL CHECK (gender IN ('MALE', 'FEMALE', 'OTHER')),
    last_name                      varchar(255) NOT NULL,
    phone_number                   varchar(255) NOT NULL,
    created_at                     date         NOT NULL DEFAULT CURRENT_DATE,
    password                       varchar(255) NOT NULL,
    iv                             varchar(255) NOT NULL,
    email_hash                     varchar(255) NOT NULL UNIQUE
);

CREATE TABLE appointment (
    id               uuid         PRIMARY KEY,
    appointment_date date         NOT NULL,
    appointment_time time(0)      NOT NULL,
    created_at       timestamp(6),
    meeting_link     varchar(255),
    reason           text,
    status           varchar(255) NOT NULL CHECK (status IN ('PENDING', 'CONFIRMED', 'CANCELLED', 'COMPLETED')),
    updated_at       timestamp(6),
    doctors_id       uuid         NOT NULL REFERENCES doctor (id),
    patient_id       uuid         NOT NULL REFERENCES patients (id)
);
