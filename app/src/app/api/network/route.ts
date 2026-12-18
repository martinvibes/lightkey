import { respond } from "@/lib/http";
import { networkStatus } from "@/lib/network";

export const dynamic = "force-dynamic";

export function GET() {
  return respond(() => networkStatus());
}
