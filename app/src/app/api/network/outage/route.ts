import { readJson, respond } from "@/lib/http";
import { setOutage } from "@/lib/network";

/** Demo control: make the issuer unreachable for a short while, or bring it back. */
export async function POST(request: Request) {
  const body = await readJson(request);
  return respond(() => setOutage(body.on === true));
}
