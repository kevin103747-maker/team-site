import { createHash } from "node:crypto";
import { createClient } from "@/lib/supabase/server";
import { getSessionInfo } from "@/lib/auth/session";
import {
  exportTables,
  fetchTable,
  findTable,
  kstStamp,
  toCsv,
} from "@/lib/export";

function plain(message: string, status: number) {
  return new Response(message, {
    status,
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "no-store",
    },
  });
}

export async function POST(request: Request) {
  // 다른 사이트에서 보낸 요청은 거부
  const origin = request.headers.get("origin");
  const host = request.headers.get("host");
  if (origin && host && new URL(origin).host !== host) {
    return plain("잘못된 요청입니다.", 403);
  }

  const supabase = await createClient();
  const { data: isOwner } = await supabase.rpc("is_owner");
  if (isOwner !== true) {
    return plain("어드민만 내보낼 수 있습니다.", 403);
  }

  const form = await request.formData();
  const format = String(form.get("format") ?? "");
  const tableKey = String(form.get("table") ?? "");
  const stamp = kstStamp();

  let body: string;
  let contentType: string;
  let filename: string;
  let scope: string;
  let totalRows: number;

  try {
    if (format === "json") {
      const results = await Promise.all(
        exportTables.map(async (t) => ({
          key: t.key,
          rows: await fetchTable(supabase, t),
        }))
      );
      const tables: Record<string, unknown[]> = {};
      const counts: Record<string, number> = {};
      for (const r of results) {
        tables[r.key] = r.rows;
        counts[r.key] = r.rows.length;
      }
      totalRows = results.reduce((sum, r) => sum + r.rows.length, 0);

      const info = await getSessionInfo();
      const meta = {
        format_version: 1,
        exported_at: new Date().toISOString(),
        exported_by: {
          id: info?.userId ?? null,
          name: info?.profile?.display_name ?? null,
          discord_id: info?.profile?.discord_id ?? null,
        },
        row_counts: counts,
        note: "이 파일 자체의 해시는 파일 안에 담을 수 없어 활동 로그(data_export)에 기록됩니다. 이 내보내기 기록은 다음 내보내기 파일부터 포함됩니다.",
      };

      body = JSON.stringify({ meta, tables }, null, 2);
      contentType = "application/json; charset=utf-8";
      filename = `team-site-backup-${stamp}.json`;
      scope = "all";
    } else if (format === "csv") {
      const table = findTable(tableKey);
      if (!table) return plain("알 수 없는 표입니다.", 400);
      const rows = await fetchTable(supabase, table);
      totalRows = rows.length;
      body = toCsv(rows);
      contentType = "text/csv; charset=utf-8";
      filename = `team-site-backup-${stamp}-${table.key}.csv`;
      scope = table.key;
    } else {
      return plain("알 수 없는 형식입니다.", 400);
    }
  } catch (e) {
    const message = e instanceof Error ? e.message : "알 수 없는 오류";
    return plain(`내보내기에 실패했습니다.\n${message}`, 500);
  }

  // 받은 파일과 같은 바이트의 해시를 계산해 활동 로그에 남김
  const sha256 = createHash("sha256").update(body, "utf8").digest("hex");
  const { error: logError } = await supabase.rpc("log_export", {
    p_format: format,
    p_scope: scope,
    p_sha256: sha256,
    p_rows: totalRows,
  });
  if (logError) {
    return plain(
      `내보내기 기록을 남기지 못해 파일을 내려주지 않았습니다.\n${logError.message}`,
      500
    );
  }

  return new Response(body, {
    status: 200,
    headers: {
      "content-type": contentType,
      "content-disposition": `attachment; filename="${filename}"`,
      "cache-control": "no-store",
      "x-content-type-options": "nosniff",
      "x-export-sha256": sha256,
    },
  });
}
