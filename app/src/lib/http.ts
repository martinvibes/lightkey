import { IssuerError } from "./issuer";

/** Runs a route handler body and turns thrown errors into a JSON error response. */
export async function respond<T>(fn: () => Promise<T> | T): Promise<Response> {
  try {
    return Response.json(await fn(), { headers: { "cache-control": "no-store" } });
  } catch (err) {
    const status = err instanceof IssuerError ? err.status : 502;
    const message = err instanceof Error ? err.message : "Something went wrong.";
    return Response.json({ error: message }, { status, headers: { "cache-control": "no-store" } });
  }
}

export async function readJson(request: Request): Promise<Record<string, unknown>> {
  try {
    const body: unknown = await request.json();
    return body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}
