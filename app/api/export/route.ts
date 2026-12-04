import { NextResponse } from "next/server";
import JSZip from "jszip";
import { getCurrentUser, getExportBundle } from "@/lib/queries";
import { buildExportFiles } from "@/lib/exportFormatter";
import { getTodayDateString } from "@/lib/utils";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const bundle = await getExportBundle();
  const { jsonContent, markdownFiles } = buildExportFiles(bundle);

  const zip = new JSZip();
  zip.file("journal-backup.json", jsonContent);
  for (const file of markdownFiles) {
    zip.file(file.path, file.content);
  }

  const buffer = await zip.generateAsync({ type: "uint8array" });
  const filename = `life-journal-${getTodayDateString()}.zip`;

  return new NextResponse(Buffer.from(buffer), {
    status: 200,
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
