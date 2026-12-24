"""Helpers for running SQL against the linked Supabase project without changing it.

Everything here either reads the catalog or runs inside a transaction that ends in
ROLLBACK (results are smuggled out through a raised exception). Migrations that are
in supabase/migrations/ but not yet applied on the remote ("pending") can be
replayed inside that transaction, so tests and types see the repo's schema.
"""
import glob
import json
import os
import re
import subprocess
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def run_sql(sql: str) -> str:
    """Runs SQL on the linked project and returns the CLI's raw stdout."""
    with tempfile.NamedTemporaryFile("w", suffix=".sql", delete=False) as f:
        f.write(sql)
        path = f.name
    try:
        proc = subprocess.run(
            ["npx", "-y", "supabase@latest", "db", "query", "--remote", "--yes", "--file", path],
            cwd=ROOT,
            stdin=subprocess.DEVNULL,
            stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL,
            text=True,
        )
        return proc.stdout
    finally:
        os.unlink(path)


def query_rows(sql: str) -> list:
    raw = run_sql(sql)
    data = json.loads(raw[raw.index("{"):])
    if "rows" not in data:
        raise RuntimeError(error_message(raw) or raw)
    return data["rows"]


def error_message(raw: str) -> str:
    """The database error text from a failed CLI run (unescaped)."""
    try:
        data = json.loads(raw[raw.index("{"):])
        msg = data["error"]["message"]
        inner = msg[msg.index("{"):]
        return json.loads(inner)["message"]
    except (ValueError, KeyError, TypeError):
        m = re.search(r"ERROR:\s+(.*?)(?:\\\\n|\\n|$)", raw)
        return m.group(1) if m else raw


def applied_versions() -> set:
    rows = query_rows("select version from supabase_migrations.schema_migrations;")
    return {r["version"] for r in rows}


def pending_migrations() -> list:
    applied = applied_versions()
    files = sorted(glob.glob(os.path.join(ROOT, "supabase/migrations/*.sql")))
    return [f for f in files if os.path.basename(f).split("_", 1)[0] not in applied]


TAG = "$acq_rollback_body$"


def run_in_rollback(body: str, payload_sql: str, extra_files=()) -> str:
    """Runs the given migration files and then `body` inside a PL/pgSQL sub-block,
    evaluates `payload_sql` (a text expression), then raises to roll the sub-block
    back. Nothing is kept. Returns the payload text."""
    script = "\n".join([open(f).read() for f in extra_files] + [body])
    if TAG in script:
        raise ValueError(f"SQL must not contain {TAG}")
    sql = f"""
create or replace function pg_temp.acq_rollback_run() returns text language plpgsql as $acq_fn$
declare v text;
begin
  begin
    execute {TAG}{script}{TAG};
    v := ({payload_sql});
    raise exception using errcode = 'P0R0B';
  exception when sqlstate 'P0R0B' then null;
  end;
  return v;
end $acq_fn$;
select pg_temp.acq_rollback_run() as payload;
"""
    raw = run_sql(sql)
    try:
        data = json.loads(raw[raw.index("{"):])
        return data["rows"][0]["payload"]
    except (ValueError, KeyError, IndexError, TypeError):
        raise RuntimeError(f"SQL run did not complete:\n{error_message(raw)}") from None
