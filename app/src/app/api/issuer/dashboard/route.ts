import { respond } from "@/lib/http";
import { dashboard } from "@/lib/issuer";

export const dynamic = "force-dynamic";

export function GET() {
  return respond(() => dashboard());
}
