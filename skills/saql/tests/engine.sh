#!/usr/bin/env bash
# Compile the film engine and check its behaviour. Runs in CI.
exec python3 "$(dirname "$0")/run.py"
