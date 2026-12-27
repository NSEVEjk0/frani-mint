import { NextRequest } from "next/server";
import { getCertificateForNft } from "@/lib/server/certificates";
import { route } from "@/lib/server/http";

export const dynamic = "force-dynamic";

export const GET = route(async (req: NextRequest, { params }: { params: Promise<{ id: string }> }) => {
  const { id } = await params;
  try {
    const certificate = await getCertificateForNft(id);
    const download = req.nextUrl.searchParams.get("download") === "1";
    return new Response(JSON.stringify(certificate, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "no-store",
        ...(download
          ? { "Content-Disposition": `attachment; filename="franimint-${id}-certificate.json"` }
          : {}),
      },
    });
  } catch (error) {
    throw error;
  }
});
