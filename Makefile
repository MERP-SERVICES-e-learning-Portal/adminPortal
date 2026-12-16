.PHONY: help install dev build preview typecheck test check docker-dev docker-dev-down docker-prod docker-prod-down docker-build docker-logs docker-down k8s-render k8s-apply k8s-status clean

IMAGE_NAME ?= ghcr.io/samabim-1/merp-admin-portal
IMAGE_TAG  ?= latest
K8S_DIR    ?= k8s/base

help: ## Show available targets
	@grep -E '^[a-zA-Z0-9_-]+:.*?## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "  \033[36m%-18s\033[0m %s\n", $$1, $$2}'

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

docker-dev: ## Start containerized dev environment with Vite HMR (:5173)
	docker compose -f docker-compose.dev.yml up --build

docker-dev-down: ## Stop dev containers
	docker compose -f docker-compose.dev.yml down

docker-build: ## Build production non-root Docker image
	docker build -t $(IMAGE_NAME):$(IMAGE_TAG) .

docker-prod: ## Start hardened production container locally (:8080)
	docker compose -f docker-compose.prod.yml up --build -d

docker-prod-down: ## Stop production containers
	docker compose -f docker-compose.prod.yml down

docker-logs: ## Tail production container logs
	docker compose -f docker-compose.prod.yml logs -f

docker-down: ## Stop all dev and prod containers
	docker compose -f docker-compose.dev.yml down
	docker compose -f docker-compose.prod.yml down

k8s-render: ## Render Kustomize manifests for inspection
	kubectl kustomize $(K8S_DIR)

k8s-apply: ## Apply Kubernetes manifests to active cluster
	kubectl apply -k $(K8S_DIR)

k8s-status: ## Check deployment, pods, and HPA status
	kubectl -n merp-admin get deploy,pods,svc,ingress,hpa

clean: ## Remove build artifacts and caches
	rm -rf dist tsconfig.tsbuildinfo .vite
