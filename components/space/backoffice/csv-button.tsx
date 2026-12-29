"use client";

import { useTransition } from "react";
import { Download } from "lucide-react";
import type { ActionResult } from "@/lib/actions/result";
import type { CsvFile } from "@/lib/data/csv";
import { downloadCsv } from "@/lib/download";
import { toast } from "@/components/ui/toast";
import { ActionButton } from "@/components/space/kit/actions";

export function CsvButton({ load, label = "Export CSV" }: { load: () => Promise<ActionResult<CsvFile>>; label?: string }) {
  const [pending, start] = useTransition();
  return (
    <ActionButton
      variant="outline"
      pending={pending}
      onClick={() =>
        start(async () => {
          try {
            const result = await load();
            if (!result.ok) {
              toast.error(result.error);
              return;
            }
            downloadCsv(result.data);
            toast.success(`Exported ${result.data.rowCount} rows.`);
          } catch {
            toast.error("Could not export. Try again.");
          }
        })
      }
    >
      {!pending && <Download />} {label}
    </ActionButton>
  );
}
