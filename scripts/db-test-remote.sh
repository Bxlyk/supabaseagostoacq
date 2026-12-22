#!/usr/bin/env bash
# Runs supabase/tests/*.test.sql against the linked project inside one transaction
# that always rolls back (no Docker needed). Pass unapplied migration files to
# test them together with the suite:
#   bash scripts/db-test-remote.sh supabase/migrations/2026..._new.sql
set -euo pipefail
cd "$(dirname "$0")/.."

out="$(mktemp -t acq-dbtest).sql"
python3 - "$out" "$@" <<'PY'
import glob, re, sys
out, extra = sys.argv[1], sys.argv[2:]
parts = ["begin;"] + [open(m).read() for m in extra]
for f in sorted(glob.glob("supabase/tests/*.test.sql")):
    t = open(f).read()
    t = re.sub(r"^\s*(begin|rollback);\s*$", "", t, flags=re.M)
    t = re.sub(r"^select (is|isnt|ok|lives_ok|throws_ok|has_trigger)\(",
               r"insert into pg_temp.t_out(r) select \1(", t, flags=re.M)
    t = t.replace("select * from no_plan();",
                  "select * from no_plan();\ncreate temp table if not exists t_out(r text);\ngrant all on t_out to public;")
    t = t.replace("select * from finish();", "")
    parts.append(t)
parts.append("""
do $$ declare total int; failed text; begin
  select count(*) into total from t_out;
  select string_agg(t_out.r, E'\\n') into failed from t_out where t_out.r like 'not ok%';
  raise exception E'PGTAP total=% failures:\\n%', total, coalesce(failed, 'none');
end $$;
rollback;""")
open(out, "w").write("\n".join(parts))
PY

npx -y supabase@latest db query --remote --yes --file "$out" 2>&1 </dev/null \
  | grep -v 'npm warn' | grep -o 'PGTAP.*' | sed 's/\\\\n/\n/g; s/\\n/\n/g'
rm -f "$out"
