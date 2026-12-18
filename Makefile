.PHONY: help install dev build preview typecheck test check docker-dev docker-dev-build docker-restart docker-logs docker-prod docker-build docker-down k8s-render k8s-apply k8s-status clean

IMAGE_NAME ?= ghcr.io/samabim-1/merp-admin-portal
IMAGE_TAG  ?= latest
K8S_DIR    ?= k8s/base

help: ## Show available targets
	@grep -E '^[a-zA-Z0-9_-]+:.*?## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-16s\033[0m %s\n", $$1, $$2}'

install: ## Install exact dependencies from lockfile
	npm ci

dev: ## Start local Vite dev server
	npm run dev

build: ## Build production bundle
	npm run build

preview: ## Preview production bundle locally
	npm run preview

typecheck: ## Run TypeScript type checking
	npm run typecheck

test: ## Run unit test suite
	npm test

check: test typecheck build ## Run all quality checks (test, typecheck, build)

docker-dev: ## Start containerized dev environment with live HMR
	docker compose --profile dev up

docker-dev-build: ## Rebuild dev container (use after package.json changes)
	docker compose --profile dev up --build --force-recreate

docker-restart: ## Restart dev container (picks up config changes)
	docker compose --profile dev restart dev

docker-logs: ## Tail dev container logs
	docker compose --profile dev logs -f dev

docker-build: ## Build production non-root Docker image
	docker build -t $(IMAGE_NAME):$(IMAGE_TAG) .

docker-prod: ## Start production container locally on :8080
	docker compose --profile prod up --build -d

docker-down: ## Stop all compose containers
	docker compose --profile dev --profile prod down

k8s-render: ## Render Kustomize manifests for inspection
	kubectl kustomize $(K8S_DIR)

k8s-apply: ## Apply Kubernetes manifests to active cluster
	kubectl apply -k $(K8S_DIR)

k8s-status: ## Check deployment, pods, and HPA status
	kubectl -n merp-admin get deploy,pods,svc,ingress,hpa

clean: ## Remove build artifacts and caches
	rm -rf dist tsconfig.tsbuildinfo .vite
