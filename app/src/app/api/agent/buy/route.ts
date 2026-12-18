import { buy } from "@/lib/agent";
import { readJson, respond } from "@/lib/http";
import { refillDemoFloat } from "@/lib/network";

export async function POST(request: Request) {
  const body = await readJson(request);
  return respond(async () => {
    const serial = typeof body.serial === "string" ? body.serial.trim().toUpperCase() : "";
    if (!serial) throw new Error("Enter the serial number printed on the device.");
    const result = await buy(serial, Number(body.days));
    // Keep the shared demo float topped up for the next visitor.
    void refillDemoFloat().catch(() => undefined);
    return result;
  });
}
