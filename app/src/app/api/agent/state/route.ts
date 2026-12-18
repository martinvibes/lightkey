import { agentState } from "@/lib/agent";
import { respond } from "@/lib/http";

export const dynamic = "force-dynamic";

export function GET() {
  return respond(() => agentState());
}
