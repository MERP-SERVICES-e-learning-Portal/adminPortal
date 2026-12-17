.DEFAULT_GOAL := help
SHELL := /usr/bin/env bash
.SHELLFLAGS := -euo pipefail -c

# ------------------------------------------------------------------------------
# Configuration
# ------------------------------------------------------------------------------
COMPOSE    := docker compose
IMAGE_NAME ?= ghcr.io/samabim-1/merp-admin-portal
IMAGE_TAG  ?= latest
K8S_DIR    ?= k8s/base
K8S_NS     ?= merp-admin

# Formatting (respects NO_COLOR)
ifndef NO_COLOR
  BOLD   := \033[1m
  CYAN   := \033[36m
  GREEN  := \033[32m
  YELLOW := \033[33m
  RESET  := \033[0m
else
  BOLD   :=
  CYAN   :=
  GREEN  :=
  YELLOW :=
  RESET  :=
endif

.PHONY: help \
	install dev build preview typecheck test check \
	dev-up dev-down dev-restart dev-logs dev-shell dev-clean \
	prod-up prod-down prod-logs docker-dev docker-prod docker-build docker-down \
	clean docker-clean clean-all \
	k8s-render k8s-apply k8s-status

help: ## Show this help message
	@awk 'BEGIN {FS = ":.*##"; printf "\n$(BOLD)MERP Admin Portal — Available Targets$(RESET)\n"} \
		/^[a-zA-Z0-9_-]+:.*?##/ { printf "  $(CYAN)%-16s$(RESET) %s\n", $$1, $$2 } \
		/^##@/ { printf "\n$(BOLD)$(YELLOW)%s$(RESET)\n", substr($$0, 5) } \
		END { printf "\n" }' $(MAKEFILE_LIST)

##@ Local Development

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

##@ Docker — Dev

dev-up: ## Build and start dev container in background (:5174)
	$(COMPOSE) --profile dev up --build -d
	@printf "$(GREEN)✔ Dev container running at http://localhost:5174$(RESET)\n"

dev-down: ## Stop and remove dev containers, volumes, and networks
	$(COMPOSE) --profile dev down --volumes --remove-orphans

dev-restart: dev-down dev-up ## Rebuild and restart dev container

dev-logs: ## Tail dev container logs
	$(COMPOSE) --profile dev logs -f dev

dev-shell: ## Open a shell inside the running dev container
	$(COMPOSE) --profile dev exec dev sh

dev-clean: ## Remove dev containers, networks, images, volumes, and local caches
	$(COMPOSE) --profile dev down --rmi all --volumes --remove-orphans
	$(MAKE) clean
	@printf "$(GREEN)✔ Dev environment cleaned$(RESET)\n"

##@ Docker — Prod & Aliases

prod-up: ## Build and start production container in background (:8080)
	$(COMPOSE) --profile prod up --build -d
	@printf "$(GREEN)✔ Prod container running at http://localhost:8080$(RESET)\n"

prod-down: ## Stop and remove production containers, volumes, and networks
	$(COMPOSE) --profile prod down --volumes --remove-orphans

prod-logs: ## Tail production container logs
	$(COMPOSE) --profile prod logs -f prod

docker-build: ## Build production non-root Docker image
	docker build -t $(IMAGE_NAME):$(IMAGE_TAG) .

docker-dev: ## Start containerized dev environment in foreground with HMR
	$(COMPOSE) --profile dev up --build

docker-prod: prod-up ## Alias for prod-up

docker-down: ## Stop and remove all compose containers and networks
	$(COMPOSE) --profile dev --profile prod down --remove-orphans

##@ Cleanup

clean: ## Remove local build artifacts and caches
	rm -rf dist tsconfig.tsbuildinfo .vite

docker-clean: ## Remove all compose containers, networks, volumes, images, and prune dangling resources
	$(COMPOSE) --profile dev --profile prod down --rmi all --volumes --remove-orphans
	docker network prune -f
	docker image prune -f
	@printf "$(GREEN)✔ Docker containers, networks, and images cleaned$(RESET)\n"

clean-all: clean docker-clean ## Full reset: local build caches + all Docker containers, networks, and images

##@ Kubernetes

k8s-render: ## Render Kustomize manifests for inspection
	kubectl kustomize $(K8S_DIR)

k8s-apply: ## Apply Kubernetes manifests to active cluster
	kubectl apply -k $(K8S_DIR)

k8s-status: ## Check deployment, pods, and HPA status
	kubectl -n $(K8S_NS) get deploy,pods,svc,ingress,hpa
