import { NextResponse } from "next/server";
import { getPublicReportBySlug } from "@/lib/db/reports";

export async function GET(
  _request: Request,
  context: { params: Promise<{ slug: string }> },
) {
  const { slug } = await context.params;
  const report = await getPublicReportBySlug(slug);

  if (!report) {
    return NextResponse.json(
      { ok: false, errorCode: "not_found", message: "Report not found." },
      { status: 404 },
    );
  }

  return NextResponse.json({ ok: true, report });
}
