# =============================================================================
# Node.js Tronics — Express + EJS + MongoDB
#
# Usage:  make <target> [PARAM=value ...]
# Run `make` or `make help` to list the targets.
# =============================================================================

# Targets that do not produce files of the same name
.PHONY: help install start debug clean reinstall test

# -----------------------------------------------------------------------------
# Parameters (override on the command line, e.g. `make start PORT=5000`)
# -----------------------------------------------------------------------------
# Port the app listens on
PORT ?= 4000
# true  = run with nodemon (restarts automatically when files change)
# false = run with plain node (no auto-reload)
WATCH ?= true
# Value passed as the DEBUG env var, which controls the `debug` module's log output.
# Named DEBUG_FILTER (not DEBUG) so a DEBUG variable already set in your shell
# can't silently replace this default.
DEBUG_FILTER ?= Tronics,Tronics:*

# Pick the program that launches app.js based on WATCH
RUNNER := $(if $(filter true,$(WATCH)),npx nodemon,node)

# Show help when `make` is run without a target
.DEFAULT_GOAL := help

# -----------------------------------------------------------------------------
# Targets
# -----------------------------------------------------------------------------
help:
	@echo ""
	@echo "Node.js Tronics"
	@echo "=============="
	@echo ""
	@echo "  make install     Install npm dependencies"
	@echo "  make start       Start the app (PORT=$(PORT), WATCH=$(WATCH))"
	@echo "  make debug       Same as start, with DEBUG=* logging"
	@echo "  make test        Run npm tests"
	@echo "  make clean       Remove node_modules"
	@echo "  make reinstall   Clean and install dependencies again"
	@echo ""
	@echo "Parameters for start / debug:"
	@echo "  PORT=5000        Listening port (default 4000)"
	@echo "  WATCH=false      Use plain node instead of nodemon (no auto-reload)"
	@echo "  DEBUG_FILTER='*' Debug log filter (default Tronics,Tronics:*)"
	@echo ""
	@echo "Examples:"
	@echo "  make start PORT=5000"
	@echo "  make start WATCH=false"
	@echo ""

# Install the dependencies listed in package.json
install:
	npm install

# Start the app. The launcher (nodemon or node) is chosen by WATCH.
start:
	PORT=$(PORT) DEBUG='$(DEBUG_FILTER)' $(RUNNER) app.js

# Start the app with verbose logging from every module.
# `DEBUG_FILTER=*` is a target-specific variable that is passed on to `start`.
debug: DEBUG_FILTER=*
debug: start

# Run the tests in test/ with Node's built-in test runner
test:
	npm test

# Delete the installed dependencies
clean:
	rm -rf node_modules

# Delete and re-install the dependencies
reinstall: clean install
