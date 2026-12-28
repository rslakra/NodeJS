# Makefile for nodeexpress-bankingportal
# Node/Express Banking Portal

# Default target: running `make` with no args prints the help.
.DEFAULT_GOAL := help

NODE_ENV ?= development

## help: list all available targets
help:
	@echo "nodeexpress-bankingportal - available targets:"
	@echo
	@grep -E '^## ' $(MAKEFILE_LIST) | sed -E 's/^## //' | \
		awk -F: '{name=$$1; desc=$$2; sub(/^ /,"",name); sub(/ +$$/,"",name)} \
			{name !~ /^\./} {printf "  \033[36m%-12s\033[0m %s\n", name, desc}'

## install: install project dependencies
install:
	@npm install

## start: run the application in watch mode (nodemon)
start:
	@npm start

## test: run the full test suite
test:
	@npm run test

## clean: remove installed dependencies
clean:
	@rm -rf node_modules

## run: install dependencies, then run the test suite and start the app
run: install test start

# List of non-file targets that always run
.PHONY: help install start test clean run
