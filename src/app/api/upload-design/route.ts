import { NextResponse } from "next/server";
import { put } from "@vercel/blob";
import { auth } from "@/lib/auth";

// Server-side Vercel Blob upload. Auth-gated. Returns the public URL.
// 4.5MB limit per file (Vercel default body size). For larger files we
// would need to switch to client-side uploads with handleUpload.

export const runtime = "nodejs";

export async function POST(req: Request) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const userId = session.user.id;

  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "No file" }, { status: 400 });
  }
  const allowed = ["image/png", "image/jpeg", "image/webp", "image/gif"];
  if (!allowed.includes(file.type)) {
    return NextResponse.json(
      { error: `Unsupported file type: ${file.type}` },
      { status: 400 }
    );
  }
  if (file.size > 4_500_000) {
    return NextResponse.json(
      { error: "File too large (max 4.5MB)" },
      { status: 413 }
    );
  }

  try {
    const blob = await put(`designs/${userId}/${Date.now()}-${file.name}`, file, {
      access: "public",
      addRandomSuffix: true,
      contentType: file.type,
    });
    return NextResponse.json({ url: blob.url, name: file.name, size: file.size });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Upload failed";
    console.error("[upload-design] error:", message);
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
