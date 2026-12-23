#!/usr/bin/env bash
# Runs supabase/tests/*.test.sql against the linked project inside one transaction
# that always rolls back (no Docker needed). Migrations in supabase/migrations/ that
# the remote has not applied yet are replayed first. See scripts/db_test_remote.py.
set -euo pipefail
cd "$(dirname "$0")/.."
exec python3 scripts/db_test_remote.py "$@"
