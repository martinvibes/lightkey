import { readJson, respond } from "@/lib/http";
import { provisionDevice } from "@/lib/issuer";

/**
 * Registers a device and returns its keys so the browser can act as that
 * device. A real device gets its key at the factory; this endpoint exists only
 * because the demo device is simulated.
 */
export async function POST(request: Request) {
  const body = await readJson(request);
  return respond(() => {
    const device = provisionDevice(typeof body.name === "string" ? body.name : "");
    return {
      serial: device.serial,
      name: device.name,
      secretKeyHex: device.secret_key_hex,
      startingCode: device.starting_code,
    };
  });
}
