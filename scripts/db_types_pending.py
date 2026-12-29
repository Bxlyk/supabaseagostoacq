"""Generates lib/supabase/database.types.ts for the repo's schema, including migrations
the remote has not applied yet (replayed in a rolled-back transaction).

`pnpm db:types` (official `supabase gen types`) can only see applied migrations. Until
pending migrations are applied this produces the same shape, so app code can be
typechecked against them. After they are applied, run `pnpm db:types` again.

    python3 scripts/db_types_pending.py            # write lib/supabase/database.types.ts
    python3 scripts/db_types_pending.py --stdout   # print instead
"""
import json
import os
import re
import sys

from remote_sql import ROOT, pending_migrations, run_in_rollback

SCHEMAS = ["api", "public", "reporting"]
TARGET = os.path.join(ROOT, "lib/supabase/database.types.ts")

CATALOG_SQL = """
select jsonb_build_object(
  'cols', (
    select coalesce(jsonb_agg(jsonb_build_object(
      's', n.nspname, 't', c.relname, 'k', c.relkind, 'c', a.attname, 'nn', a.attnotnull,
      'def', a.atthasdef or a.attidentity <> '', 'ty', t.typname, 'cat', t.typcategory,
      'et', et.typname, 'tt', t.typtype, 'ett', et.typtype, 'tns', tn.nspname
    ) order by n.nspname, c.relname, a.attnum), '[]')
    from pg_attribute a
    join pg_class c on c.oid = a.attrelid
    join pg_namespace n on n.oid = c.relnamespace
    join pg_type t on t.oid = a.atttypid
    join pg_namespace tn on tn.oid = t.typnamespace
    left join pg_type et on et.oid = t.typelem and t.typcategory = 'A'
    where n.nspname = any(%(schemas)s) and c.relkind in ('r', 'p', 'v', 'm')
      and a.attnum > 0 and not a.attisdropped
  ),
  'vcu', (
    select coalesce(jsonb_agg(jsonb_build_object('s', view_schema, 'v', view_name,
      'ts', table_schema, 't', table_name, 'c', column_name)), '[]')
    from information_schema.view_column_usage
    where view_schema = any(%(schemas)s)
  ),
  'upd', (
    select coalesce(jsonb_agg(jsonb_build_object('s', n.nspname, 't', c.relname,
      'u', pg_relation_is_updatable(c.oid, false))), '[]')
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = any(%(schemas)s) and c.relkind = 'v'
  ),
  'fks', (
    select coalesce(jsonb_agg(jsonb_build_object(
      's', n.nspname, 't', c.relname, 'name', con.conname, 'rs', rn.nspname, 'rt', rc.relname,
      'cols', (select jsonb_agg(a.attname order by k.o) from unnest(con.conkey) with ordinality k(n, o)
               join pg_attribute a on a.attrelid = con.conrelid and a.attnum = k.n),
      'rcols', (select jsonb_agg(a.attname order by k.o) from unnest(con.confkey) with ordinality k(n, o)
                join pg_attribute a on a.attrelid = con.confrelid and a.attnum = k.n),
      'one', exists (
        select 1 from pg_index i
         where i.indrelid = con.conrelid and i.indisunique and i.indpred is null
           and (select array_agg(x order by x) from unnest(i.indkey::int2[]) x)
             = (select array_agg(x order by x) from unnest(con.conkey) x))
    )), '[]')
    from pg_constraint con
    join pg_class c on c.oid = con.conrelid
    join pg_namespace n on n.oid = c.relnamespace
    join pg_class rc on rc.oid = con.confrelid
    join pg_namespace rn on rn.oid = rc.relnamespace
    where con.contype = 'f' and n.nspname = any(%(schemas)s)
  ),
  'fns', (
    select coalesce(jsonb_agg(jsonb_build_object(
      's', n.nspname, 'name', p.proname, 'retset', p.proretset, 'ndef', p.pronargdefaults,
      'rt', rt.typname, 'rtt', rt.typtype, 'rcat', rt.typcategory, 'ret', ret.typname, 'rrel', rrel.relname,
      'rrels', rreln.nspname,
      'args', (
        select coalesce(jsonb_agg(jsonb_build_object(
          'name', coalesce(p.proargnames[u.o], ''), 'mode', coalesce(p.proargmodes[u.o], 'i'),
          'ty', t.typname, 'cat', t.typcategory, 'et', et.typname, 'tt', t.typtype
        ) order by u.o), '[]')
        from unnest(coalesce(p.proallargtypes, p.proargtypes::oid[])) with ordinality u(oid, o)
        join pg_type t on t.oid = u.oid
        left join pg_type et on et.oid = t.typelem and t.typcategory = 'A'
      )
    )), '[]')
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    join pg_type rt on rt.oid = p.prorettype
    left join pg_type ret on ret.oid = rt.typelem and rt.typcategory = 'A'
    left join pg_class rrel on rrel.oid = rt.typrelid and rt.typtype = 'c'
    left join pg_namespace rreln on rreln.oid = rrel.relnamespace
    where n.nspname = any(%(schemas)s) and p.prokind = 'f'
      and rt.typname not in ('trigger', 'event_trigger')
  )
)::text
"""

SCALARS = {
    "bool": "boolean",
    "int2": "number", "int4": "number", "int8": "number",
    "float4": "number", "float8": "number", "numeric": "number",
    "json": "Json", "jsonb": "Json",
    "text": "string", "varchar": "string", "bpchar": "string", "uuid": "string", "name": "string",
    "date": "string", "time": "string", "timetz": "string", "timestamp": "string",
    "timestamptz": "string", "interval": "string", "inet": "string", "citext": "string",
    "bytea": "string",
    "void": "undefined",
    "record": "Record<string, unknown>",
}


def ts_type(ty, cat, et=None):
    if cat == "A" and et:
        return f"{SCALARS.get(et.lstrip('_'), 'unknown')}[]"
    return SCALARS.get(ty, "unknown")


def col_type(c):
    t = ts_type(c["ty"], c["cat"], c["et"])
    if not c["nn"]:
        return t + " | null"
    return "NonNullable<Json>" if t == "Json" else t


def obj(fields, indent):
    pad = " " * indent
    if not fields:
        return "{}"
    lines = "\n".join(f"{pad}  {k}: {v}" for k, v in fields)
    return "{\n" + lines + "\n" + pad + "}"


def inline(fields, indent, key):
    one = "{ " + "; ".join(f"{k}: {v}" for k, v in fields) + " }"
    if len(f"{' ' * indent}{key}: {one}") <= 80:
        return one
    return obj(fields, indent)


def relationships(fks, indent):
    if not fks:
        return "[]"
    pad = " " * indent
    out = ["["]
    for fk in sorted(fks, key=lambda f: f["name"]):
        out += [
            f"{pad}  {{",
            f'{pad}    foreignKeyName: "{fk["name"]}"',
            f"{pad}    columns: [{', '.join(json.dumps(c) for c in fk['cols'])}]",
            f"{pad}    isOneToOne: {'true' if fk['one'] else 'false'}",
            f'{pad}    referencedRelation: "{fk["rt"]}"',
            f"{pad}    referencedColumns: [{', '.join(json.dumps(c) for c in fk['rcols'])}]",
            f"{pad}  }},",
        ]
    out.append(f"{pad}]")
    return "\n".join(out)


def never_block(indent):
    pad = " " * indent
    return "{\n" + pad + "  [_ in never]: never\n" + pad + "}"


def render(cat):
    cols, fks, fns = cat["cols"], cat["fks"], cat["fns"]
    upd = {(u["s"], u["t"]): u["u"] for u in cat["upd"]}
    out = [
        "export type Json =",
        "  | string",
        "  | number",
        "  | boolean",
        "  | null",
        "  | { [key: string]: Json | undefined }",
        "  | Json[]",
        "",
        "export type Database = {",
        "  // Allows to automatically instantiate createClient with right options",
        "  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)",
        "  __InternalSupabase: {",
        '    PostgrestVersion: "17.1"',
        "  }",
    ]
    for s in SCHEMAS:
        rels = {}
        for c in cols:
            if c["s"] == s:
                rels.setdefault((c["t"], c["k"]), []).append(c)
        tables = sorted((t, cs) for (t, k), cs in rels.items() if k in ("r", "p"))
        views = sorted((t, cs) for (t, k), cs in rels.items() if k in ("v", "m"))
        out.append(f"  {s}: {{")

        # Tables
        if not tables:
            out.append("    Tables: " + never_block(4))
        else:
            out.append("    Tables: {")
            for t, cs in tables:
                cs = sorted(cs, key=lambda c: c["c"])
                row = [(c["c"], col_type(c)) for c in cs]
                ins = [(c["c"] + ("?" if (not c["nn"] or c["def"]) else ""), col_type(c)) for c in cs]
                up = [(c["c"] + "?", col_type(c)) for c in cs]
                tfks = [f for f in fks if f["s"] == s and f["t"] == t and f["rs"] == s]
                out += [
                    f"      {t}: {{",
                    "        Row: " + obj(row, 8),
                    "        ComputedFields: never",
                    "        Insert: " + obj(ins, 8),
                    "        Update: " + obj(up, 8),
                    "        Relationships: " + relationships(tfks, 8),
                    "      }",
                ]
            out.append("    }")

        # Views
        if not views:
            out.append("    Views: " + never_block(4))
        else:
            out.append("    Views: {")
            for t, cs in views:
                cs = sorted(cs, key=lambda c: c["c"])
                field = col_type
                out += [f"      {t}: {{", "        Row: " + obj([(c["c"], field(c)) for c in cs], 8),
                        "        ComputedFields: never"]
                mask = upd.get((s, t), 0)
                if mask & 8:
                    out.append("        Insert: " + obj([(c["c"] + "?", field(c)) for c in cs], 8))
                if mask & 4:
                    out.append("        Update: " + obj([(c["c"] + "?", field(c)) for c in cs], 8))
                vcols = {c["c"] for c in cs}
                used = {(u["t"], u["c"]) for u in cat["vcu"] if u["s"] == s and u["v"] == t and u["ts"] == s}
                vfks = [
                    f for f in fks
                    if f["s"] == s and f["rs"] == s
                    and all((f["t"], c) in used and c in vcols for c in f["cols"])
                ]
                out += ["        Relationships: " + relationships(vfks, 8), "      }"]
            out.append("    }")

        # Functions
        sfns = sorted((f for f in fns if f["s"] == s), key=lambda f: f["name"])
        if not sfns:
            out.append("    Functions: " + never_block(4))
        else:
            out.append("    Functions: {")
            for f in sfns:
                ins = [a for a in f["args"] if a["mode"] in ("i", "b", "v")]
                outs = [a for a in f["args"] if a["mode"] in ("o", "b", "t")]
                ndef = f["ndef"] or 0
                args = []
                for i, a in enumerate(ins):
                    opt = i >= len(ins) - ndef
                    args.append((a["name"] + ("?" if opt else ""), ts_type(a["ty"], a["cat"], a["et"])))
                args.sort(key=lambda x: x[0].rstrip("?"))
                args_ts = inline(args, 8, "Args") if args else "Record<PropertyKey, never>"
                if outs and (f["retset"] or f["rt"] == "record"):
                    cols_ts = obj(sorted((a["name"], ts_type(a["ty"], a["cat"], a["et"])) for a in outs), 8)
                    ret = cols_ts + ("[]" if f["retset"] else "")
                elif f["rtt"] == "c" and f["rrel"]:
                    rc = sorted((c for c in cols if c["s"] == f["rrels"] and c["t"] == f["rrel"]), key=lambda c: c["c"])
                    ret = obj([(c["c"], col_type(c)) for c in rc], 8)
                    ret += "[]" if f["retset"] else ""
                else:
                    ret = ts_type(f["rt"], f["rcat"], f["ret"]) + ("[]" if f["retset"] else "")
                one = f"      {f['name']}: {{ Args: {args_ts}; Returns: {ret} }}"
                if "\n" not in one and len(one) <= 80:
                    out.append(one)
                    continue
                out += [f"      {f['name']}: {{", f"        Args: {args_ts}", f"        Returns: {ret}", "      }"]
            out.append("    }")
        out.append("    Enums: " + never_block(4))
        out.append("    CompositeTypes: " + never_block(4))
        out.append("  }")
    out.append("}")
    return "\n".join(out) + "\n"


def tail_from_existing():
    text = open(TARGET).read()
    i = text.index("type DatabaseWithoutInternals")
    return text[i:]


def entries(text):
    """Splits the file into (key, block) pairs, keyed by schema, section and entry name."""
    out, schema, section, cur = [], None, None, None
    for line in text.split("\n"):
        m = re.match(r"^  (\w+): \{$", line)
        if m:
            schema = m.group(1)
        m = re.match(r"^    (\w+): ", line)
        if m:
            section = m.group(1)
        m = re.match(r"^      (\w+): \{", line)
        if m and schema in SCHEMAS:
            cur = [(schema, section, m.group(1)), [line]]
            out.append(cur)
            if line.endswith("}"):
                cur = None
            continue
        if cur:
            cur[1].append(line)
            if line == "      }":
                cur = None
            continue
        out.append([None, [line]])
    return [(k, "\n".join(v)) for k, v in out]


def shape(block):
    return re.sub(r"[\s;]", "", block)


def keep_unchanged(new, old):
    """Keeps the official generator's output for entries the pending migrations do not touch."""
    before = {k: v for k, v in entries(old) if k}
    out = []
    for k, block in entries(new):
        prev = before.get(k) if k else None
        if prev is not None:
            view = k[1] == "Views"
            if shape(prev) == shape(block) or (view and shape(prev.split("ComputedFields")[0]) == shape(block.split("ComputedFields")[0])):
                block = prev
        out.append(block)
    return "\n".join(out)


def main():
    pending = pending_migrations()
    for f in pending:
        print(f"pending migration included: {os.path.basename(f)}", file=sys.stderr)
    schemas_sql = "array[" + ", ".join(f"'{s}'" for s in SCHEMAS) + "]::name[]"
    payload = run_in_rollback("", CATALOG_SQL.replace("%(schemas)s", schemas_sql), pending)
    text = keep_unchanged(render(json.loads(payload)), open(TARGET).read()) + "\n" + tail_from_existing()
    if "--stdout" in sys.argv:
        sys.stdout.write(text)
    else:
        open(TARGET, "w").write(text)
        print(f"wrote {os.path.relpath(TARGET, ROOT)}", file=sys.stderr)


if __name__ == "__main__":
    main()
