/** Shapes of the API responses, for the browser. Type-only: nothing here runs on the client. */
import type { agentState, PurchaseResult } from "./agent";
import type { dashboard } from "./issuer";
import type { networkStatus } from "./network";

export type AgentState = Awaited<ReturnType<typeof agentState>>;
export type NetworkStatus = Awaited<ReturnType<typeof networkStatus>>;
export type IssuerDashboard = Awaited<ReturnType<typeof dashboard>>;
export type { PurchaseResult };

export type Phase = "idle" | "paying" | "paid" | "failed";
