import { buy } from "@/lib/agent";
import { readJson, respond } from "@/lib/http";

export async function POST(request: Request) {
  const body = await readJson(request);
  return respond(() => {
    const serial = typeof body.serial === "string" ? body.serial.trim().toUpperCase() : "";
    if (!serial) throw new Error("Enter the serial number printed on the device.");
    return buy(serial, Number(body.days));
  });
}
