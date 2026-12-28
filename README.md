# Ìlera

Hospital software built for Nigerian hospitals: patients book and track
visits, and staff run the day. This repo holds every part of it.

```text
apps/
  web/        patient app: Vite, React 19, TypeScript, Tailwind 4   (:5180)
  staff/      staff app: doctor, nurse, pharmacy, admin, crew, partners; demo (:5190)
  site/       public website for hospitals: one page, no sign-in       (:5170)
  api/        Spring Boot 4 API, Java 17, PostgreSQL                (:8080)
packages/
  ui/         Ìlera design system: tokens, logo, Adire pattern, buttons, states
```

Code with no hospital logic that more than one app can use goes in
`packages/ui`. Everything else stays in its app.

## Run it

The quickest way: `make dev` runs the patient app, the staff app and the
website together and opens them in your browser. `make` lists every command
(`make up` for Docker, `make check` for typecheck, lint and build).

Needs Node 22, pnpm 9, and for the API, Java 17 and PostgreSQL.

```bash
pnpm install
pnpm dev          # patient app in demo mode, no backend needed
```

Open http://localhost:5180 and use the demo patient.

The staff app runs on its own, with made-up data:

```bash
pnpm dev:staff    # http://localhost:5190, any staff ID and any 6-digit PIN
pnpm dev:site     # http://localhost:5170, the public website
```

Staff ID ENU-0233 signs in as Nurse Funke (screens under `/nurse`), ENU-0318
as Sani the pharmacist (under `/pharmacy`), ENU-0101 as Toyin the admin
(under `/admin`), ENU-0610 as Grace in the lab (under `/lab`), ENU-0527 as Chidi on the AMB-2 crew (under `/crew`, a phone screen); any other ID signs in as Dr Okafor. The sign-in page has a button for each.
Partners (FRSC, police, fire) open `/er?code=RS-14` with no sign-in.

To run against the API (PostgreSQL running, with a `hospital` database):

```bash
cp apps/api/.env.example apps/api/.env       # fill in the secrets
cp apps/web/.env.example apps/web/.env       # set VITE_API_MODE=live
pnpm dev:api                                 # API with the dev profile
pnpm dev
```

The staff app has a live mode too. These screens then use the API; every other
staff screen still shows demo data:

- sign-in, the check-in desk, vitals, the nurse's Ward and beds, and the
  ambulance control room
- the crew's van phone
- Messages and calls for doctors, nurses and pharmacists, and the doctor's
  Online visits
- the doctor's Today (prescribing, admitting, patients on the ward), Orders,
  Results, Admit, Discharge, Theatre and Book a surgery
- the pharmacy's Prescriptions, Collection desk (with the patient's bill) and Stock
- the admin's Beds (the bed manager gives beds), Money and Ambulances


```bash
cp apps/staff/.env.example apps/staff/.env   # set VITE_API_MODE=live
pnpm dev:api
pnpm dev:staff
```

In live mode the staff ID and PIN are checked by the API, and five wrong PINs
lock that ID for 15 minutes. The dev seed gives every demo staff ID (ENU-0412
Dr Okafor, ENU-0233 Nurse Funke and the rest) the same PIN; it is in
`DevSeed.java`. It also books today's clinic for Dr Okafor and Dr Ude, and
gives Dr Okafor three lab results to review (with earlier readings, so the
trends show). ENU-0610 is Grace Obi in the lab: she takes samples and writes results on the
lab bench (`/lab`).

Beds go free → in use (the bed manager gives one) → cleaning (the patient went
home) → free (a nurse marks it clean). The database allows one open stay per
patient and one patient per bed, and never two surgeries in a theatre at once.
A surgery starts only when all six safety checks are ticked; emergencies skip
the money, never the checks. Theatres run 08:00 to 18:00, Lagos time.

Ambulances: the control-room nurse takes a call (or sees a request from the
patient app), sets red, amber or green, and sends a free van. The crew phone
moves the job on (with the patient, on the way in), logs what they do and the
readings, and writes the handover from that log; a nurse or doctor at the door
accepts it, and the van goes to be cleaned until the crew marks it ready. A van
is on one job at a time, and a patient who asks twice gets the same job. No
step asks for money or for "are you sure". ENU-0527 Chidi rides AMB-2 and
ENU-0526 Ike rides AMB-1. In live mode the patient app's Ambulance screen asks
for one and follows it.

Messages and calls: staff message any doctor, nurse or pharmacist; a patient
and a doctor message each other once the patient has booked with that doctor.
Messages are kept as written (the database refuses edits). Staff start voice
or video calls from a conversation; the other person sees a ringing banner on
any screen, and a call nobody answers in 45 seconds is marked missed. Online
visits: the patient opens the waiting room from their visit on the day, and
the doctor lets them in, with video or voice only. Calls carry microphone,
camera and screen sharing, are not recorded, and work with the camera off on a
weak signal. In live mode the patient app's Messages (under Me) and online
visit are real too.

Calls go through `apps/calls`, a small mediasoup service. The API decides who
may join a call and hands out a pass that lasts two minutes, signed with
`CALLS_SECRET`; the calls service accepts only those passes. Run it with the
same secret in `apps/api/.env` and `apps/calls/.env`:

```bash
cp apps/calls/.env.example apps/calls/.env   # set CALLS_SECRET (openssl rand -hex 32)
pnpm dev:calls                               # :4443; the dev servers forward /calls to it
```

Installing builds mediasoup's media worker from source on machines with no
prebuilt one (Intel Macs): it needs Python 3 and a C++ compiler and takes a
few minutes. If Python cannot verify certificates, install with
`SSL_CERT_FILE=/etc/ssl/cert.pem pnpm install`. Without the calls service,
messages still work and calls say they cannot connect.

Billing: a line goes on the patient's bill when a visit is checked in, a test or
medicine is ordered, or a surgery is booked; each ward night is added just
after midnight (and any not yet added at discharge). Cancelling takes an unpaid
line off; a paid one is flagged on the Money page for a refund. The desk can
take a deposit and pay lines from it later; the admin discounts a line with a
reason and records money given back, from a receipt or what is left of a
deposit. Nothing waits for payment, and emergencies never do.
The desk (admin, nurse, pharmacist) takes cash, card or transfer. In live mode
the patient app's Bill, Pay and Receipt screens are real too: patients pay on
Paystack's own page, and a payment counts only once the API has asked Paystack
itself (from the return link or the signed webhook at
`POST /api/billing/paystack/webhook`). Online payment stays off until
`PAYSTACK_SECRET_KEY` is set; use a test key (`sk_test_...`) until the
hospital's account is live. The API refuses to start with a key that is not
a secret key (a `pk_...` public key), and with a live key (`sk_live_...`)
unless `PAYSTACK_LIVE=true` says that is meant. In test mode the patient's
Bill says no real money is taken. Before going live: set the webhook URL in
the Paystack dashboard to `https://<api host>/api/billing/paystack/webhook`,
pay one small real bill end to end, and check it on the desk's day total.
Prices in `V7__billing.sql` are development data.

ENU-0318 Sani and ENU-0321 Ese are pharmacists. The pharmacist who prepares a
prescription cannot also mark it ready: a second one checks it. Stock comes off
the count when it is marked ready, and every change is kept in `stock_movement`.
A doctor cannot prescribe a medicine that matches one of the patient's recorded
allergies (by name, or by its group, such as penicillin).

Early-warning score (Phase 2): each set of vitals gets a NEWS2 score, worked
out by the API from breathing, oxygen level, oxygen or air, blood pressure,
pulse, alertness and temperature. The nurse's form asks for oxygen or air and
alertness; the score shows under the reading, as a tag in the nurse's queue and
on the doctor's list, with whether it went up. A missing reading makes the
score a minimum ("≥ 3"); children under 16 are not scored. It is a prompt: it
changes no priority and decides nothing. The thresholds follow the published
NEWS2 chart and are in `visits/News2.java`; a clinical lead must check them
and the response lines before real use.

Ops forecasts (Phase 2): plain counts from the hospital's own records, no
trained model yet, and none of them changes anything by itself. Each screen
says how its numbers are worked out.
- Missed bookings: the check-in desk marks "Didn't come" once a booking's time
  has passed; checking the patient in later puts it back. The desk's "Worth a
  reminder call" list covers the next 7 days and pulls each patient's missed
  and kept bookings towards the usual rate (with fewer than 20 past bookings,
  only patients who missed before are listed). It is for planning calls,
  never a reason to treat anyone differently.
- Beds: the admin's Beds page shows free beds on each ward for the next 7
  nights, from the doctor's expected day home (a new, optional field when
  admitting) or else the ward's usual stay over the last 180 days.
- Stock: the pharmacy's Stock page shows how long each medicine lasts at the
  last 4 weeks' rate, and says order now (7 days or less, or below the reorder
  line) or order soon (21 days or less). Those day limits are placeholders
  until supplier delivery times are recorded.
The dev seed adds made-up history (dispensing, past bookings, past ward stays)
so these screens have something to show; its dispensing rows do not change the
shelf counts.

Prediction log and training data (Phase 3, first part):
- Every guess is written to the `prediction` table: each NEWS2 score when the
  reading is saved, and once a day the missed-booking chances, the bed
  outlook and the stock forecast. Rows hold ids and numbers only. The
  database refuses to change or delete a guess; only its outcome is filled in,
  once, when it is known (booking kept or missed; beds in use counted from
  8 pm on the night; units given out in the week; admitted within 2 days of a
  NEWS2 reading). The log runs every hour (`MODELS_LOG_SCHEDULED=false` stops
  it).
- The admin's Models page shows each model's card (what it does, what it is
  checked against, its limits) and how it has done so far.
- The de-identified copy lives in the `research` schema and is the only data
  model training reads. It holds only patients whose latest answer to model
  training is yes, under a keyed code instead of their id, with no names,
  contacts, addresses, hospital numbers or notes, ages in 5-year bands, and
  every date of a patient moved by the same 1 to 26 weeks. Small groups: if
  fewer than 5 patients (`RESEARCH_MIN_GROUP`) share an age band and gender,
  their age becomes a 20-year band, then unknown, then their gender unknown;
  anyone still in a smaller group is left out, and the Models page says how
  many. It is rebuilt in full every night at 02:30 Lagos time
  (`RESEARCH_REBUILD_SCHEDULED=false` stops that) and from the Models page,
  one rebuild at a time, so a patient who says no is gone by the next
  morning. It needs `RESEARCH_SECRET` (see `apps/api/.env.example`); keep that
  key out of the copy and never change it.
- Training reads the copy through its own login, `ilera_research`, which can
  read the four research tables and nothing else. Make it once, after the API
  has started, with `make research-login` (Docker, `RESEARCH_DB_PASSWORD` in
  `.env`) or `make research-login-local`. On Postgres 14 or older, every role
  can still create tables in `public`; run
  `REVOKE CREATE ON SCHEMA public FROM PUBLIC` once as the owner if that
  matters (Docker uses Postgres 16, where it is already so). In dev, most made-up patients say
  yes and one says no.

Phone calls: screens show only the last digits of a phone number. Call
(on the doctor's record for the next of kin, the desk's reminder list, and
the release desk's family call) fetches the full number for that one call
(`GET /api/visits/patients/{id}/phone?who=PATIENT|KIN`, nurse, doctor or
admin) and shows it as a link a phone can dial. Each fetch is in the audit
log under the patient. Nothing places the call for you: there is no phone
system behind it, and emergency pages still do not ring a phone.

Dictated notes (Whisper, English only): "Speak the note" under a visit note
and under a call's notes records the person's own microphone in the browser,
sends it to `POST /api/dictation` (doctor or nurse), which passes it to the
model service's `/transcribe`, and adds the text to the box to check and edit.
The audio is read from memory and not written to disk or kept by either
service, and nothing is tied to a patient until the person saves the note.
On a call it shows only after the call ends, so the other side is not
recorded. Off until the model service has faster-whisper:
`cd apps/ml && uv add faster-whisper`, then rebuild; the first request
downloads the model (`WHISPER_MODEL`, default `small.en`, about 500 MB, into
`WHISPER_DIR` if set). Until then the button says speech to text is not
installed. Whole-call transcripts (both voices) are not built: they need the
patient's consent and recording on the calls service.

Text messages (BulkSMS Nigeria): off unless `SMS_ENABLED=true` and
`BULKSMSNIGERIA_API_TOKEN` is set. `BULKSMSNIGERIA_SANDBOX` is on by default:
the sandbox takes messages without delivering them; set it to `false` only
with a live token and an approved sender ID (`BULKSMSNIGERIA_SENDER_ID`).
- Three texts: the visit reminder (17:00 the evening before, or from the
  desk), the emergency page to a doctor, and "a new answer waiting" for a
  consent question. Texts say as little as possible: no doctor, department,
  reason or patient name, since anyone can read a locked phone.
- The number is decrypted from the record only to send. `sms_message` keeps
  one row per text (kind, visit or page, and what happened), never the
  number or the words, so nothing is sent twice. Nothing is retried on its
  own: a provider that did not answer may still have sent it.
- Delivery reports and the account balance are not read yet.

Model service (Phase 3, `apps/ml`, Python): trains the missed-booking model
and answers it quietly next to the counting rule.
- `make ml-train` reads only the `research` schema, trains a logistic
  regression on the latest bookings held out by date, compares it with the
  counting rule (Brier score), and records the run in MLflow
  (`apps/ml/mlflow.db`, not committed). Each new version becomes the "shadow"
  model. It refuses to train on fewer than 200 finished bookings.
  `make ml-train SOURCE=synthetic` uses made-up bookings to test the setup;
  such runs are tagged and the Models page says their numbers mean nothing.
- `make ml` runs the service on 127.0.0.1:8090. The API asks it once a day
  about upcoming bookings of patients who said yes to model training, sending
  only numbers and categories (no ids, names or dates), and logs its answers
  as SHADOW. Staff never see them; the reminder list still uses the rule.
  Outcomes are filled in the same way, so the Models page compares the two on
  the same bookings.
- Set `ML_SECRET` to the same value in `apps/api/.env` and `apps/ml/.env`, and
  `ML_URL` in the API's. Leave them empty and nothing is asked.
- `make ml-test` runs the Python tests. Run `uv sync` in `apps/ml` once first.
- MLflow's own pages: `cd apps/ml && uv run mlflow ui --backend-store-uri sqlite:///mlflow.db`.
- Deterioration model (`make ml-worse`): from one set of vitals, the age band
  and gender, the chance of being admitted to a ward within 2 days, the same
  outcome NEWS2 is measured against. Gradient boosting, so missing vitals
  are fine. It reads `research.vitals` and needs at least 500 readings and
  30 admissions. The API asks it within the hour after each reading of a
  patient who said yes to model training (never while the nurse is saving),
  logs the answer as SHADOW, and the Models page compares it with NEWS2 on
  the same readings. It never replaces NEWS2 and staff never see it.
- Synthea, to test the setup: download `synthea-with-dependencies.jar` from
  github.com/synthetichealth/synthea/releases into `apps/ml/.synthea/`
  (not committed; check its sha256 against the release page), run
  `make ml-synthea`, then `make ml-worse SOURCE=synthea`. Only ids, birth
  dates, gender, vital signs and visit types are read. Synthea's patients
  are American and made up, and they are admitted for reasons unrelated to
  their vitals, so the result only proves the pipeline works. On 1,500
  patients only 0.3% of readings were followed by admission, and just 2 in
  the test set, so its scores mean nothing; the Models page says so.

Lab results carry the range and flag the lab reports; the app does not hold
its own reference ranges. A patient sees a result only after the doctor who
ordered it signs it off with a message in plain words.

The dev profile adds made-up departments, doctors and a test patient if they
are missing (`apps/api/src/main/java/.../config/DevSeed.java` has the
sign-in). Email is off unless `MAIL_ENABLED=true`, so local runs never send
real mail.

## Run it with Docker

Needs only Docker. This runs Postgres, the API, the model service, both apps and the website
together.

```bash
cp .env.example .env
```

Fill in `.env`: a database password, `JWT_SECRET` (at least 32 characters)
and `ENCRYPTION_SECRET_KEY` (`openssl rand -base64 32` makes one). Git ignores
`.env`, and no secret is copied into an image. Then:

```bash
docker compose up --build
```

- Patient app: http://localhost:5180 (its `/api` goes to the API, so no CORS)
- Staff app: http://localhost:5190
- Website: http://localhost:5170
- API: http://localhost:8080 (Postgres is only reachable inside Docker)

The patient app uses demo data unless `.env` has `WEB_API_MODE=live`; it is
baked in at build time, so rebuild after changing it. The database is kept in
the `db-data` volume; `docker compose down -v` deletes it.

The model service (`ml`) is reachable only by the API, never from outside.
Set `ML_SECRET` and `RESEARCH_SECRET` in `.env` to turn it on; with
`ML_SECRET` empty the API never asks it. Its image is large (about 2.3 GB,
mostly MLflow). MLflow's runs and models live in the `ml-data` volume. Train
inside Docker, not on the host, so the paths MLflow records still work:
- `make docker-ml-train` trains both models on the de-identified copy (build
  the copy first from the admin's Models page) and restarts the service so it
  loads them.
- `make docker-ml-synthea` trains the deterioration model on Synthea's CSVs
  in `apps/ml/.synthea/out/csv` (see the Synthea note above).

## Checks

```bash
pnpm typecheck
pnpm lint
pnpm build        # patient and staff apps
pnpm build:api    # API jar
pnpm --filter @ilera/calls test   # call passes
```

## Frontend layout

The patient app (`apps/web`) and the staff app (`apps/staff`) are organised by
domain, the same way as the chimis-v2 client:

```text
src/
├── app/router.tsx      # routes only; imports each module's barrel
├── components/         # app UI with no domain meaning (shell, buttons, empty states)
├── lib/                # the HTTP client, config, session, time and date helpers
└── modules/<domain>/   # ward, pharmacy, theatre, booking, billing, ...
    ├── components/     # one file per screen; a folder when the screen has parts
    ├── hooks/          # TanStack Query hooks for this domain
    ├── lib/            # labels and helpers for this domain
    ├── api.ts          # this domain's endpoints
    ├── types.ts        # this domain's API shapes
    └── index.ts        # the public API: nothing outside imports deeper
```

The rules:
- **Names:** files are kebab-case. A screen with its own parts gets a folder,
  and its main file is named after the folder (`ward/ward.tsx`).
- **Live and demo:** a screen's live version sits next to it (`ward-live.tsx`).
  The main file shows the demo or the live one depending on `VITE_API_MODE`.
- **Imports:**
  - Inside a module, use relative paths.
  - From another module, import only its barrel (`@/modules/ward`).
  - For anything else, use `@/components/...` or `@/lib/...`.
- **Roles:** a screen used by several roles lives once, in its domain. The
  staff app's per-role screens of a shared view (`doctor-messages`,
  `nurse-messages`) sit together in that domain's module.

## Screens on the API

The staff and patient apps use these endpoints when started with
`VITE_API_MODE=live`; without it they show demo data. Each screen keeps its
demo version beside a `-live.tsx` file.

Still demo only, with no API behind them yet: the edge-case pages and the
calls and messages demos. The admin's Other hospitals and Family links screens have
no demo data, so they only work with the API.

- Patient record (doctors and nurses): `GET /api/records/{patientId}` (allergies,
  readings with NEWS2, visits with diagnoses, medicines from the last 180 days,
  results, stays, and the next of kin with only the last two digits of their
  phone), `POST /api/records/{patientId}/allergies`, and the doctor's own list
  `GET /api/records/mine?q=`.
- Visit notes: `GET` and `PUT /api/visits/{id}/note`. Only the doctor seeing
  the patient writes it, and it locks when the visit finishes. The patient
  reads the plain-words part with `GET /api/patients/{id}/visit-notes`; the
  admin cannot.
- Referrals between clinics: `GET /api/referrals` (sent and incoming),
  `POST /api/referrals`, then `/{id}/accept`, `/decline`, `/book` (the doctor
  who accepted books the patient in with themself), `/letter` and `/cancel`.
- The doctor's week: `GET /api/schedule/week?day=`, and
  `POST` / `DELETE /api/schedule/time-off`. Patients cannot book into time off:
  those slots come back as taken from `/api/appointments/doctor/{id}/booked`.
- Admin (ADMIN only):
  - `GET /api/admin/overview`: today's bookings and arrivals by hour, each
    clinic's bookings against its 30-minute slots, and what needs a person
    (booking clashes, bookings inside time off, staff without a PIN, results
    waiting over a day for sign-off).
  - `GET /api/admin/visits?day=` lists every booking, flagging clashes, time off
    and patients worth a reminder; it leaves out the reason for the visit.
    `POST /api/admin/appointments/{id}/move` moves a booking to a doctor in
    the same clinic.
  - `GET /api/admin/people` lists all staff in one place.
    `POST /api/admin/people` adds a nurse, pharmacist, crew member or lab staff
    member.
  - `POST /api/admin/people/{role}/{id}/setup-code` gives a one-time code
    (72 hours; five wrong tries cancel it). The person then chooses their own
    PIN with `POST /api/auth/staff-setup`. `/api/admin/people/staff/{id}/off`
    and `/on` turn an account off or back on.
  - `GET /api/admin/activity?day=&kind=&patientId=` reads the audit log in plain
    words. `/api/admin/activity.csv` downloads a whole day.
  - `GET /api/admin/accounts?q=` lists patient accounts without records,
    showing the last two digits of the phone.
  - `GET /api/admin/roles` shows who can do what. It is read only: changing
    access is a code change.
  - The admin can no longer read a patient's lab results
    (`/api/patients/{id}/results`).
- Pharmacy stock:
  - Stock is tracked by batch: `POST /api/pharmacy/batches` (a delivery) and
    `GET /api/pharmacy/batches?medicineId=`. Medicine leaves the shelf from the
    batch that runs out of date first.
  - Out-of-date stock is never given out. A batch is out of date from its
    expiry day on.
  - Stock from before batches were tracked has no expiry and is used last.
  - A shelf count cannot go below what the batches still hold; write the
    missing stock off first.
  - `GET /api/pharmacy/expiry?days=90` lists batches running out of date.
    `POST /api/pharmacy/batches/{id}/write-off` takes out expired, damaged or
    sent-back stock.
  - Restock requests:
    - The pharmacist asks (`POST /api/restock`) and can change (`PUT`) or
      `cancel` it until the admin decides.
    - The admin will `approve`, changing amounts if needed, or `send-back`
      with a reason.
    - The pharmacist then calls `receive` with each line's batch number and
      expiry date, which puts it on the shelf.
    - `GET /api/restock` shows open and recent requests and what was received
      this month. `GET /api/restock/suggestions` proposes about six weeks of
      anything running low.
  - `GET /api/pharmacy/safety` (pharmacy and doctors) lists each prescription
    the allergy check stopped, and what was prescribed next.
- Ward care (doctors and nurses only):
  - Ward obs: `POST` and `GET /api/admissions/{id}/obs`, scored with NEWS2.
    They show on the patient record, but are not used to train or check the
    models, which learn from clinic readings.
  - Medicine orders: the doctor orders a medicine for a stay at set times
    (`POST /api/admissions/{id}/meds`, checked against recorded allergies) and
    stops it with `POST /api/ward-meds/{id}/stop`.
  - The round: `GET /api/wards/{id}/round?time=HH:MM` lists today's doses at
    that time. With no time, it shows the first round that still has doses
    left.
  - A nurse records each dose once (`POST /api/ward-meds/{id}/doses`). Given
    needs the wristband checked; held or refused needs a reason.
  - Handover: `GET /api/wards/{id}/handover` shows each patient's latest note
    and their last NEWS2. `PUT /api/admissions/{id}/handover` writes a new
    note.
  - Tasks: `GET` and `POST /api/tasks`, `/done` and `/reopen`.
  - `GET /api/nurse/shift` gives the nurse's first screen: who is waiting for
    vitals, who is with a doctor, bed use, the next round and open tasks.
  - Theatre prep uses `GET /api/surgeries/{id}` and the existing checks.
- Emergencies (doctors and nurses; nothing here asks about payment):
  - `GET /api/er/board`: the bays, who is waiting, and who is on the way
    (partner notices from the last three hours, and vans coming here).
  - `POST /api/er/cases` starts a case. Someone not yet known gets a short
    description ("Unknown man, about 30") in place of a record; the nurse
    picks the colour. `GET /api/er/cases/{id}`, then `/colour`, `/bay`,
    `/notes`, `/vitals` (scored with NEWS2), `/seen` (the doctor is with them)
    and `/close` with the outcome, which also closes the pages.
    `/link` (also for the admin) links the real record, and the readings move
    with it.
  - Paging: `POST /api/pages`, `GET /api/pages/mine`, `GET /api/pages/{id}`,
    and `POST /api/pages/{id}/reply` with COMING or CANT. CANT passes the page
    on at once, to the doctor named or the next one free. A page shows each
    step (alert, call, speakers, next doctor) with when it is due and whether
    it happened. Every 10 seconds, a page nobody answered goes to the next
    doctor on duty who is free and was not already paged. If nobody is free,
    the case says so. Speakers only ever say the doctor's name and the place.
  - `GET` and `PUT /api/admin/emergency-settings` (admin): the step times,
    quiet hours, which wards stay quiet at night, voice, languages and the 112
    listing.
  - Partners (admin): `GET` and `POST /api/admin/partners`, `/{id}/new-code`,
    `/off` and `/on`. Each partner's link needs no sign-in:
    `GET /api/partner-link/{code}` shows only the partner's name, and
    `POST /api/partner-link/{code}/notices` says what happened, how many of
    each colour and when they arrive. The team marks a notice seen with
    `POST /api/er/notices/{id}/seen`. Set the emergency phone line with
    `ER_LINE`.
- Ambulance road work:
  - Crew: `GET /api/crew/job/scene`, `POST /api/crew/job/hold` (with a
    reason) and `/clear`, and `/sos` (no confirm step).
  - The control room: `GET /api/ambulance/alerts` lists holds and calls for
    help still open, `GET /api/ambulance/jobs/{id}/scene`, and
    `POST /api/ambulance/jobs/{id}/sos-seen` (nurse).
  - Where the van can go: `GET /api/ambulance/destinations` gives our free
    beds per ward and the other hospitals. The admin keeps that list with
    `GET` and `POST /api/admin/hospitals`, and `PUT /api/admin/hospitals/{id}`.
  - Looking back at a job: `POST /api/ambulance/jobs/{id}/onset` (when
    symptoms started), and `GET /api/ambulance/jobs/{id}/look-back` (minutes in
    each leg, from the job's own times). `POST .../lessons` notes what cost
    time or went right, and `POST /api/ambulance/lessons/{id}/done` marks a
    step done.
- Deaths (doctors, nurses and the admin desk):
  - `GET /api/deaths/prepare?patientId=` (or `erCaseId=`), for the doctor:
    the ward and bed, next of kin, and whether there was surgery in the last
    24 hours or a weapon wound. The doctor decides about the police; Ìlera
    never suggests a cause.
  - `POST /api/deaths` (doctor) signs the record. It needs the time, a second
    person who checked (a nurse or another doctor), the cause in the doctor's
    words, whether the police must be told, and when and how the family was
    told (in person or by call). It can't be changed after.
  - Signing ends the stay (the nights up to the death are billed, the bed
    goes to cleaning), closes an open emergency case as died, and cancels
    bookings, surgeries and referrals. It stops ward medicines, closes open
    nurse tasks, and cancels prescriptions not yet handed over (their unpaid
    lines come off the bill).
  - After signing, the record is read only: the database refuses new visits,
    readings, orders, prescriptions, admissions, charges and messages. The
    patient account can no longer sign in.
  - `GET /api/colleagues` (doctors, nurses and the admin) lists doctors,
    nurses and admins by name and role, with no phone numbers, to pick the
    second person who checked.
  - `GET /api/deaths` lists those not yet released (burials today first),
    then those released in the last 30 days, and any whose morning call to
    the family is still not made.
  - `POST /api/deaths/{id}/family-call` (doctor, nurse or desk) records the
    call to the family, with an optional note. It is due at 09:00 Lagos time
    the morning after signing; the desk's "Deaths and release" menu counts
    deaths still to release or with the call due.
    `GET /api/deaths/{id}` and `/api/deaths/patient/{patientId}` show one.
    Only doctors and nurses see the cause.
  - Release (admin desk): `/{id}/id-check` (only the kind of ID is kept, never
    its number), `/{id}/form` (the desk witnesses it), `/{id}/police-cleared`
    (also doctors), `/{id}/belongings` (counted by two people), `/{id}/mortuary`
    (nurse or desk), `/{id}/bill-talk` (after the burial, a plan, or ask to
    waive it), and `/{id}/release`.
  - Release never looks at the bill. It does wait for the police report when
    the doctor said the police must be told.
  - Someone who died in emergency before their record was found is recorded
    against the case. Linking the record later moves the death to it, and
    release waits until then.
- On the way (no location is ever sent or kept):
  - On the visit day, until check-in, the patient says they are on the way,
    running late (each with about how many minutes away) or can't come:
    `GET /api/me/on-the-way` and `POST /api/me/on-the-way/{appointmentId}`.
  - `GET /api/visits/on-the-way` shows a doctor their own patients still to
    come today, and the clinic nurses everyone, with how late each may be.
    Only the doctor can message the patient, through the normal messages.
  - What was said is deleted within an hour after the visit day.
- The ambulance call-in screen uses the existing job: the clock since it
  started (`/onset`), notes for the crew, CPR coaching noted on the job, and
  the crew's updates as they come in. There is no live transcript.
- Patient app (PATIENT only, except where said):
  - `POST /api/auth/sign-up` (no sign-in) makes an account and signs the
    patient in. The password must be 10 to 72 characters. It records their
    answer on reminders.
  - Sign-up can take `hospitalNumber` and `appCode`: the account then joins
    that walk-in's record (the desk's name stays; a birthday on file must
    match). `GET`/`POST /api/visits/patients/{id}/app-code` (nurse, doctor
    or admin) shows whether the patient has an account and gives a code.
  - `POST /api/auth/password-reset` (no sign-in) `{email}` always answers
    202 and emails a link only to a living patient's account.
    `POST /api/auth/password-reset/confirm` `{token, password}` sets the new
    password (204), or 410 when the link has expired or was used.
  - `GET /api/me/home`:
    - the next visit (theirs or family's)
    - results signed in the last two weeks
    - what is left to pay
    - today's doses taken
    - medicines ready to collect
    - family in hospital or with an ambulance on the way
  - `GET` and `PUT /api/me/profile`: phone, address, emergency contact,
    language, HMO and SMS reminders. The language is stored only: medical text
    stays in English.
  - `GET /api/me/medicines`: medicines from the last 180 days, with the
    doctor's directions. The patient sets their own reminder times
    (`PUT /api/me/medicines/{itemId}/times`) and marks doses
    (`POST .../doses`). Ìlera does not read times out of the directions. Set
    the pharmacy line with `PHARMACY_LINE`.
  - Family:
    - `GET /api/me/family` lists the people I act for, the people who act
      for me, and requests waiting for me.
    - `POST /api/me/family` asks, with the person's hospital number and date
      of birth. They say `/yes` or `/no` from their own account, and either
      person can end it with `DELETE /api/me/family/{id}`.
    - The desk links a child, or someone who can't use the app, in person
      with `POST /api/admin/family-links` and a note.
    - Family can book and cancel visits, see the bill and pay it, follow a
      stay (`/api/me/family/{id}/stay`: ward, bed, day and charges by day) and
      follow an ambulance (`/api/me/family/{id}/ambulance`), each only if the
      link allows it. `PUT /api/me/family/{linkId}/access`
      `{visits, bill, stay, ambulance}` is for the person acted for only.
    - They can't see results, notes or consents.
  - Consent for a procedure:
    - The surgeon writes what happens, why, the risks and what happens if
      they say no (`PUT /api/surgeries/{id}/consent-form`).
    - The nurse with the patient opens it for two hours
      (`POST .../consent-form/with-me`).
    - Only the patient signs, on their own phone
      (`POST /api/me/consents/{id}/sign`). Signing ticks the theatre's consent
      check in the nurse's name.
    - The patient asks the surgeon in writing
      (`POST /api/me/consents/{id}/questions`, up to five waiting at once).
      A doctor answers each one
      (`POST /api/surgeries/{id}/consent-questions/{questionId}/answer`), and
      the patient reads the answer before signing. Questions and answers are
      kept as written. The surgeon's Theatre menu counts unanswered ones.

## Known gaps

- Setup codes are shown to the admin to pass on by hand; there is no SMS.
- Emails decrypt the stored address just before sending (appointment
  emails and the password reset link). Sending goes straight to Gmail SMTP
  with no queue or retry, and nothing records whether an email arrived.
- The sign-in slowdown by address (10 free wrong tries in 15 minutes, then a
  wait of up to 30 seconds) is kept in the `sign_in_try` table, so every API
  instance shares it and a restart does not reset it. The address is the
  one nginx puts in `X-Forwarded-For`, trusted only from private-network
  proxies (`server.forward-headers-strategy=native`). A proxy in front of
  nginx must be on a private network too, or every caller looks like it.
- The staff side menu counts come from `GET /api/menu-counts`, polled every
  30 seconds. The nurse's Medicines count is ward doses whose time today has
  come with nothing recorded; Handover is ward patients with no handover note
  in the last 12 hours (there are no set shift times). The pharmacist sets the
  window hours from the menu (`PUT /api/pharmacy/window`); there is one window
  and no weekend or holiday hours.
- The medicine list and allergy groups in `V5__pharmacy.sql` are development
  data. A pharmacist must review them before real use. The allergy check only
  catches allergies that are written down, and there are no dose or
  drug-interaction checks yet.
- Unit costs on restock requests are what the pharmacist types: there is
  no supplier price list or budget yet. Ward supplies (gloves, drips) are not
  stocked, only medicines.
- Ward cupboard stock counts units, not doses: the doctor says how many
  units one dose takes. Only the pharmacy can fill a cupboard, and there is no
  return from a ward back to the pharmacy shelf yet. As-needed (PRN) limits are
  whatever the doctor types; Ìlera holds the nurse to them but never suggests
  them, and nobody has checked them clinically.
- HMO and NHIA: the admin adds each scheme on Money and sets the share (0–100%)
  it pays for each kind of service (`/api/billing/hmos`); Ìlera sets no
  shares itself and none are seeded. The desk records a patient's scheme and
  enrolee number on the bill (`PUT /api/billing/patients/{id}/scheme`). New
  lines then split: the patient pays their part, and the scheme's part goes
  on the claims list for that scheme and month, which finance downloads as a
  spreadsheet (`/api/billing/hmos/{id}/claims.csv?month=YYYY-MM`) and sends
  by hand. A line the scheme pays in full is never asked of the patient.
  Lines already on a bill keep their split when the scheme or a share
  changes. Not built: checking cover with the scheme, pre-authorisation
  codes, sending claims, tracking what a scheme rejects or pays, and
  per-item (not per-kind) shares. The patient's own "HMO" profile field is
  still free text they type; the desk's record is the one billing uses.
- Refunds are recorded in the app but the
  money goes back by hand (cash or transfer); nothing is sent back through
  Paystack. A discount needs only the admin's reason, with no second approval.
  Prices are development data for finance to replace.
  The Paystack flow is tested against a stand-in for Paystack, not the real
  service; try it with a test key before going live.
- Calls: someone in a live staff call can ask up to two more staff in (four
  people at most); it rings for them, and a guest leaving does not end the
  call. Online visits stay between the patient and their doctor. A TURN relay
  (coturn) is in Docker Compose behind the `turn` profile
  (`docker compose --profile turn up`), and the API hands out passwords that
  last six hours when `TURN_URLS` and `TURN_SECRET` are set. It has been checked
  that compose accepts it and that the passwords match coturn's shared-secret
  form, but no call has been tried through it on a real strict network. It runs
  without TLS (port 5349 is not set up), and `CALLS_ANNOUNCED_ADDRESS` must
  still be the server's public address. A staff call can be about one patient: doctors and nurses
  show one part of that record (allergies, medicines, readings, tests or
  stays) as plain lines, and call notes can go on the record, kept as written.
  Sharing is not a screen share of the record page, and the patient app has no
  call notes. Messages can carry one photo (JPEG, PNG, WebP) or PDF up to
  5 MB, checked by its first bytes and kept in the database as sent; there is
  no virus scan, and big files would be better in object storage. There are no
  push notifications, and messages send no text; the apps check for new
  messages every few seconds.
- Ambulances: the dispatch and crew screens show a Google map image (pickup
  P, hospital H), the road distance and drive time with traffic now, and a
  "Directions in Google Maps" link for the crew's phone. The pickup is the
  app's phone pin, or else the caller's words. The route is worked out on the
  server (`GET /api/ambulance/jobs/{id}/route`) and kept on the job until
  either end changes. Settings: `GOOGLE_MAPS_SERVER_KEY` (Routes API, stays in
  the API), `GOOGLE_MAPS_BROWSER_KEY` (Maps Static API; limit it to the staff
  app's address in Google Cloud) and `HOSPITAL_LATITUDE`/`HOSPITAL_LONGITUDE`
  for "This hospital". Without them the screens say what is missing and the
  job goes on. The pickup place goes to Google to draw the map and work out
  the route. There is no live van position and no route line on the map. The edge-case
  pages are still demo screens. Ambulance fees: a base fee plus a rate per km
  of road from the pickup to where the van went, set by the admin on Fleet
  (`GET`/`PUT /api/ambulance/price`; the dev seed sets ₦15,000 + ₦500/km as
  development data). The fee is worked out every 2 minutes after the hospital
  takes the handover and goes on the patient's bill as one line; it is never
  asked for before or during a trip. With no price, no road distance (no map
  key) or no patient record yet, it waits and is tried again for 30 days, and
  the job says which (`GET /api/ambulance/jobs/{id}/fee`). An unknown patient
  is billed once their emergency record is linked. The call-in
  screen keeps notes only: no transcript. The CPR coach steps are English
  only.
- Fleet (`/admin/fleet`):
  - The admin moves crew between vans (`PUT /api/ambulance/crew/{staffId}`),
    never while either van is on a job.
  - The crew rota (`GET`/`PUT /api/ambulance/rota`) covers 7 days on screen
    and up to 8 weeks ahead. Day is 08:00–20:00 and night 20:00–08:00, Lagos
    time; these are placeholders for the hospital to confirm. Ìlera only
    refuses a day shift straight after a night. The rota never stops the
    control room sending a van.
  - Planned trips: the patient or family book one in the app ("Book a
    trip", at least 2 hours and at most 30 days ahead); the desk confirms a
    van (two trips in one van are at least 2 hours apart), marks it done or
    cancels it with a reason. Nothing is charged, no one is sent a message,
    and a nurse riding along is not tracked. The menu count adds trips
    waiting for a van to vans off the road.
- On the way: the patient says it themselves (on the way, late, can't come);
  nothing tracks their phone. Only the patient's own doctor can message them
  from that screen.
- The discharge checklist (take-home medicines, follow-up, getting home) is
  saved with the stay. "Booked" needs a follow-up booking and "at the
  pharmacy" a prescription written since admission, but Ìlera does not check
  that transport or family really came.
- Ward obs (`/nurse/obs`): the patient's doctor or nurse picks how often obs
  are due (every 1 to 24 hours, `PUT /api/admissions/{id}/obs-every`); Ìlera
  never suggests a frequency from the score. A late set shows on the list and
  as the "Ward obs" menu count, but nothing rings or pages anyone. The list's
  NEWS2 pill shows only the number, even when readings were missing.
- Surgery times are offered every day of the week, 08:00 to 18:00. The admin
  closes a theatre, or all of them, for a while (`/admin/theatres`,
  `POST /api/theatres/closures`); booking times skip it, a booking inside it
  is refused, and a closure over a booked surgery is refused until the
  surgery is moved. There is no theatre staff rota.
- Lab bench: the scientist types each value, the range the lab uses and the
  flag; the app sets no ranges or flags itself. A critical value shows as a red
  alert on every screen of the ordering doctor until they mark it seen or sign
  it, but it rings no phone and goes to no other doctor if they are away, so
  the bench still says to phone them. The lab corrects a sent result from the
  bench's "Sent" tab (last 3 days) with a reason; the old report is kept, and a
  signed result goes back to the doctor to sign again. There is no analyser
  link, barcode scanning or messages screen for the lab yet.
- NEWS2 uses oxygen scale 1 only: there is no way yet to mark a patient for
  scale 2 (lower oxygen target), so those patients score too high. It is not
  validated in pregnancy, and pregnancy is not recorded. The ambulance crew's
  readings are not scored yet. Nothing alerts the doctor by itself: the nurse is told to tell
  them. The vitals fields' quick hints ("Normal", "A bit fast") are older,
  looser checks and can disagree with the score (BP 98 shows "Normal" but
  scores 2).
- Ops forecasts: patients who said yes to reminders get one text the evening
  before a visit, and the desk can send it earlier from the reminder list;
  everyone else gets a call from the desk, with the number in the record. An online visit's booking is marked done once
  the call was answered and then ended (a dropped call can be picked up
  again the same day). A visit where the doctor never let the patient in
  is not marked, so the desk decides if it was missed. The bed forecast
  does not guess new admissions. The doctor can move the expected day home
  during the stay (`PUT /api/admissions/{id}/expected-home`, on the
  discharge screen); forecasts already logged keep what they said then. Stock has no supplier delivery times or expiry in the
  forecast.
- Prediction log: bed nights are only measured if the log runs that
  evening; a night it misses stays unmeasured. NEWS2 readings saved before
  the log existed are not in it.
- De-identified copy: the small-group check covers age and gender only. A
  rare ward, specialty or run of dates can still narrow someone down, and
  nobody has reviewed the copy for that yet.
- Model service: two models, missed bookings and deterioration. Neither is
  trained on real patients yet (the local copy is far too small). Synthea is
  used only for the deterioration model; it has no missed bookings. Synthea
  has no consciousness or oxygen readings, so that model learns nothing about
  them until it is trained on the de-identified copy. No model can go live: that needs a person's
  decision and a code change, on purpose. In Docker, training reads the
  database with the main login until a research-only login exists. The service
  reloads its model only on start or `POST /reload`, and the live features
  count past bookings up to today while training counts those before the
  booking day (close, not identical).
- Emergencies:
  - The paged doctor gets a text with the place only (never the summary),
    when SMS is on. Nothing rings a phone or plays the speakers yet: the API
    only works out which step is due, for the screens to show.
  - Speaker lines are English only. Other languages are stored as a setting
    and are not spoken.
  - The police are not told about a crew's call for help; the control room
    sees it and calls.
  - Someone who came in unknown needs their record linked before medicine
    orders, an admission or a bill.
  - Live video from the van: on the crew phone, "Video the control room"
    rings the nurse who took the job (`POST /api/crew/job/video`), on the
    same calls service as staff calls. Nothing is recorded. The call is about
    the job's patient when they are known, and the job log notes it. A job no
    nurse has taken gets "use the radio or phone". It needs the calls service
    running and a phone signal good enough for video.
  - Stepping up picks a doctor working now (by working hours and time off).
    If nobody is working, it pages the doctor on call that night
    (`/admin/theatres`, `PUT /api/on-call`; nights run 18:00 to 08:00, a
    placeholder for the hospital to confirm). Between 08:00 and 18:00 with
    nobody working, it still says to call the head of department. Paging
    the on-call doctor is not tested yet, by test or by hand: the tests
    can't set the time of day.
- Deaths:
  - The doctor can print a death notice (`/death-notice/{id}`, and from the
    release desk) made only from the signed record. The certificate of cause
    of death (`/death-certificate/{id}`, `GET`/`POST
    /api/deaths/{id}/certificate`) is a made-up specimen for this test app in
    the usual international layout: Part I is the chain of causes, (a) to
    (d), each with onset to death; Part II has other conditions; then manner
    of death, autopsy, pregnancy (women only, optional) and the doctor's MDCN
    number as they type it. Every copy says "specimen, not valid for
    registration". Only a doctor signs it, once; the doctor types every
    cause and Ìlera suggests none. Admins see that it exists, not the causes.
    It is not the official NPC form and is not sent to the registry. Nothing
    is sent to the family's phone. The patient app's "For the family" page is a static demo
    screen.
  - The reminder to call the family is a count on the desk's menu and a
    panel on the release screen. Nobody is phoned or sent a message, and
    released records drop off the desk's list after 30 days once the call
    is recorded.
  - Signing can't be undone in the app: a wrong record needs a database fix
    by hand.
- Patient app:
  - A walk-in joins their desk record at sign-up with their hospital number
    and a one-time app code. The desk gives the code (check-in after a
    walk-in, or Admin > Patients) after checking ID. It works once for 7 days,
    five wrong tries end it, and only its hash is kept. Without a code,
    sign-up makes a new record, and two records for one person are still
    merged by hand.
  - There is no email or phone check at sign-up.
  - Patients can reset a forgotten password from the sign-in screen. The
    link is emailed, works once for 30 minutes, and at most three are sent an
    hour. Resetting does not sign out a phone that is already signed in (its
    token runs out within a day). Staff reset through the admin's setup code.
  - Visit reminders go by text (see Text messages). Medicine reminders are
    stored and shown in the app only; no text is sent for them.
  - Family access has four switches the person acted for sets on Family:
    visits, the bill, a hospital stay and the ambulance. All start on. With
    the bill off, a stay shows no amounts. Results, notes and consents are
    never shared. Links the desk makes for a child start with all four on,
    and the app has no way yet for a parent to change a child's switches.
  - Signing is not blocked while a question is unanswered: the screen says
    so, and the patient decides. When the surgeon answers, a patient who
    said yes to reminders gets a plain text ("a new answer waiting in the
    app"); the surgeon gets no text when a question is asked.
  - The consent text is English only. Other languages are read aloud by a
    nurse until a checked translation exists.
- The API's code follows Spring Java Format, and the build and tests check
  it. `npm run dev` in `apps/api` skips the check so a half-done edit still
  runs. Run `./mvnw spring-javaformat:apply` in `apps/api` before committing.
