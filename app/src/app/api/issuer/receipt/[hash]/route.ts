import { respond } from "@/lib/http";
import { redeliver } from "@/lib/issuer";

export const dynamic = "force-dynamic";

export async function GET(request: Request, { params }: { params: Promise<{ hash: string }> }) {
  const { hash } = await params;
  const token = new URL(request.url).searchParams.get("token") ?? "";
  return respond(async () => ({ preimage: await redeliver(hash, token) }));
}
