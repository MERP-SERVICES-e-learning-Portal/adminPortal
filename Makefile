.PHONY: install dev build preview typecheck test check docker-dev docker-prod docker-down clean

install:
	npm ci

dev:
	npm run dev

build:
	npm run build

preview:
	npm run preview

typecheck:
	npm run typecheck

test:
	npm test

check: test typecheck build

docker-dev:
	docker compose --profile dev up --build

docker-prod:
	docker compose --profile prod up --build -d

docker-down:
	docker compose --profile dev --profile prod down

clean:
	rm -rf dist tsconfig.tsbuildinfo
