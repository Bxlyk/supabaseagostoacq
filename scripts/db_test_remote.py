"""Runs supabase/tests/*.test.sql against the linked project in one transaction that
always rolls back (no Docker needed). Migrations in the repo that the remote has not
applied yet are replayed first, so the suite tests the repo's schema.

    python3 scripts/db_test_remote.py                 # pending migrations + all tests
    python3 scripts/db_test_remote.py --applied-only  # test the live schema as it is
"""
import glob
import os
import re
import sys

from remote_sql import ROOT, pending_migrations, run_in_rollback


def adapt(test_sql: str) -> str:
    t = re.sub(r"^\s*(begin|rollback);\s*$", "", test_sql, flags=re.M)
    t = re.sub(
        r"^select (is|isnt|ok|lives_ok|throws_ok|has_trigger|has_table|has_function|results_eq)\(",
        r"insert into pg_temp.t_out(r) select \1(",
        t,
        flags=re.M,
    )
    t = t.replace("select * from no_plan();", "")
    return t.replace("select * from finish();", "")


SETUP = """
create extension if not exists pgtap with schema extensions;
select * from no_plan();
create temp table t_out(r text);
grant all on t_out to public;
"""


def summarize(payload: str) -> str:
    """Keeps each failure and its first diagnostic lines; drops long SQL context dumps."""
    out, keep = [], 0
    for line in payload.splitlines():
        if line.startswith("not ok") or not line.startswith("#"):
            out.append(line)
            keep = 4
        elif keep > 0 and "CONTEXT" not in line:
            out.append(line)
            keep -= 1
        else:
            keep = 0
    return "\n".join(out)


def main() -> int:
    pending = [] if "--applied-only" in sys.argv else pending_migrations()
    for f in pending:
        print(f"pending migration included: {os.path.basename(f)}")
    tests = sorted(glob.glob(os.path.join(ROOT, "supabase/tests/*.test.sql")))
    body = SETUP + "\n".join(adapt(open(f).read()) for f in tests)
    payload = run_in_rollback(
        body,
        "select format('total=%s failures:%s', count(*), "
        "coalesce(E'\\n' || string_agg(r, E'\\n') filter (where r like 'not ok%'), ' none')) from t_out",
        pending,
    )
    print(f"PGTAP {summarize(payload)}")
    return 1 if "not ok" in payload else 0


if __name__ == "__main__":
    sys.exit(main())
