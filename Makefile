# Short commands for running Ìlera. Type `make` to see them all.
# Works with the make that comes with macOS (GNU Make 3.81).

WEB   := http://localhost:5180
STAFF := http://localhost:5190
SITE  := http://localhost:5170
OPEN  := $(shell command -v open || command -v xdg-open)

.DEFAULT_GOAL := help
.PHONY: help install dev open web staff site api ml ml-train ml-worse ml-synthea ml-test check up down logs docker-ml-train docker-ml-synthea research-login research-login-local

help: ## Show these commands
	@grep -E '^[a-z-]+:.*## ' $(MAKEFILE_LIST) | awk -F':.*## ' '{printf "  make %-8s %s\n", $$1, $$2}'

install: ## Install the packages
	pnpm install

dev: install ## Run the patient app, staff app and website, and open them
	@echo "Patient app  $(WEB)    (Use the demo patient)"
	@echo "Staff app    $(STAFF)    (tap a name, then any 6 digits)"
	@echo "Website      $(SITE)"
	@echo "Press Ctrl+C to stop them."
	@(sleep 4 && $(MAKE) --no-print-directory open) &
	pnpm --parallel --filter @ilera/web --filter @ilera/staff --filter @ilera/site dev

open: ## Open the three apps in your browser
	@$(OPEN) $(SITE); $(OPEN) $(WEB); $(OPEN) $(STAFF)

web: ## Run only the patient app
	pnpm dev

staff: ## Run only the staff app
	pnpm dev:staff

site: ## Run only the website
	pnpm dev:site

api: ## Run the Spring Boot API (needs Java 17, PostgreSQL and apps/api/.env)
	pnpm dev:api

ml: ## Run the model service (needs uv and apps/ml/.env)
	cd apps/ml && uv run --env-file .env uvicorn ilera_ml.service:app --host 127.0.0.1 --port 8090

ml-train: ## Train the missed-booking model on the de-identified copy (SOURCE=synthetic for made-up data)
	cd apps/ml && uv run --env-file .env python -m ilera_ml.train --source $(or $(SOURCE),research)

ml-worse: ## Train the deterioration model on the de-identified copy (SOURCE=synthea for Synthea's made-up patients)
	cd apps/ml && uv run --env-file .env python -m ilera_ml.deterioration --source $(or $(SOURCE),research)

ml-synthea: ## Make 1,500 made-up adults with Synthea (needs apps/ml/.synthea/synthea-with-dependencies.jar, see README)
	cd apps/ml/.synthea && java -Xmx3g -jar synthea-with-dependencies.jar -p 1500 -s 42 -cs 42 -a 16-90 \
		--exporter.baseDirectory=./out --exporter.csv.export=true --exporter.fhir.export=false \
		--exporter.hospital.fhir.export=false --exporter.practitioner.fhir.export=false --exporter.years_of_history=5

ml-test: ## Test the model service
	cd apps/ml && uv run pytest -q

check: ## Typecheck, lint and build everything
	pnpm typecheck && pnpm lint && pnpm build

up: ## Run everything in Docker (needs .env, see .env.example)
	docker compose up --build -d
	@echo "Patient $(WEB) · Staff $(STAFF) · Website $(SITE) · API http://localhost:8080"

down: ## Stop the Docker stack
	docker compose down

logs: ## Follow the Docker logs
	docker compose logs -f

docker-ml-train: ## In Docker: train both models on the de-identified copy, then restart the model service
	docker compose run --rm ml python -m ilera_ml.train --source research
	docker compose run --rm ml python -m ilera_ml.deterioration --source research
	docker compose restart ml

docker-ml-synthea: ## In Docker: train the deterioration model on Synthea's CSVs (apps/ml/.synthea/out/csv), then restart
	docker compose run --rm -v "$(CURDIR)/apps/ml/.synthea/out/csv:/synthea:ro" ml python -m ilera_ml.deterioration --source synthea --dir /synthea
	docker compose restart ml

research-login: ## In Docker: make the training login that reads only the de-identified copy (RESEARCH_DB_PASSWORD in .env)
	docker compose exec -T db sh -c 'test -n "$$RESEARCH_DB_PASSWORD" || { echo "Set RESEARCH_DB_PASSWORD in .env, then docker compose up -d db"; exit 1; }; psql -U "$$POSTGRES_USER" -d hospital -v pw="$$RESEARCH_DB_PASSWORD"' < docker/research-login.sql

research-login-local: ## Local Postgres: the same login (RESEARCH_DB_PASSWORD in the shell)
	@test -n "$$RESEARCH_DB_PASSWORD" || { echo "Set RESEARCH_DB_PASSWORD first"; exit 1; }
	psql -h localhost -d hospital -v pw="$$RESEARCH_DB_PASSWORD" -f docker/research-login.sql
