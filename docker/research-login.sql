-- The database login for model training: it can read the de-identified copy and nothing else.
-- Safe to run again (it resets the password). Run it after the API has started once, so the
-- research tables exist, as the database owner:
--   make research-login          (Docker; RESEARCH_DB_PASSWORD in .env)
--   make research-login-local    (local Postgres; RESEARCH_DB_PASSWORD in the shell)
\set ON_ERROR_STOP on

SELECT 'CREATE ROLE ilera_research LOGIN'
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ilera_research') \gexec

ALTER ROLE ilera_research WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT PASSWORD :'pw';

-- Nothing outside the research schema. (Postgres 15+ also lets no one but the owner create
-- tables in public.)
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM ilera_research;

SELECT format('GRANT CONNECT ON DATABASE %I TO ilera_research', current_database()) \gexec
GRANT USAGE ON SCHEMA research TO ilera_research;
GRANT SELECT ON research.patient, research.appointment, research.vitals, research.stay TO ilera_research;
-- research.build names the admin who rebuilt the copy: not needed for training.
REVOKE ALL ON research.build FROM ilera_research;
