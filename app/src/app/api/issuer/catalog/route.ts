import { respond } from "@/lib/http";
import { catalog } from "@/lib/issuer";

export const dynamic = "force-dynamic";

export function GET() {
  return respond(() => catalog());
}
