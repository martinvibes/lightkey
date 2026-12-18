"use client";

import { daysLabel, formatUnits, timeAgo } from "@/lib/format";
import { groupCode } from "@/lib/preimage";
import type { IssuerDashboard, NetworkStatus } from "@/lib/types";
import { Lines } from "./ui";

const STATUS: Record<string, string> = {
  paid: "Paid",
  open: "Awaiting payment",
  cancelled: "Withdrawn unpaid",
  expired: "Expired unpaid",
};

export default function IssuerLog({
  data,
  network,
}: {
  data: IssuerDashboard | null;
  network: NetworkStatus | null;
}) {
  return (
    <>
      <div className="act-head">
        <Lines id="books-heading">
          {[
            "The solar company\u2019s books.",
            <>
              No payment, <em className="serif">no code released.</em>
            </>,
          ]}
        </Lines>
        <p className="lede" data-reveal>
          What {data?.issuer.name ?? "the solar company"} sees. It never gave
          the agent an account or a credit line, and a code shows here only
          after it was paid for.
        </p>
      </div>

      <div className="stats" data-reveal>
        <div>
          <b>{data ? formatUnits(data.totals.revenue) : "0.00"}</b>
          <p>{data?.asset ?? "CKB"} collected</p>
        </div>
        <div>
          <b>{data?.totals.daysSold ?? 0}</b>
          <p>Days of light sold</p>
        </div>
        <div>
          <b>{data?.totals.devices ?? 0}</b>
          <p>Kits registered</p>
        </div>
      </div>

      <div className="sheet mt-8 overflow-x-auto" data-reveal>
        {!data ? (
          <p className="sheet-pad text-muted">
            Loading the solar company&rsquo;s records.
          </p>
        ) : data.sales.length === 0 ? (
          <p className="sheet-pad text-muted">
            No sales yet. The first one you make shows up here.
          </p>
        ) : (
          <table className="ledger">
            <thead>
              <tr>
                <th>Kit</th>
                <th>Bundle</th>
                <th className="end wide-only">Price</th>
                <th>Code released</th>
                <th className="wide-only">Age</th>
              </tr>
            </thead>
            <tbody>
              {data.sales.slice(0, 8).map((sale) => (
                <tr key={sale.paymentHash}>
                  <td className="font-mono text-sm">{sale.serial}</td>
                  <td>{daysLabel(sale.days)}</td>
                  <td className="end num wide-only">
                    {formatUnits(sale.amount)}{" "}
                    <span className="unit">{sale.asset}</span>
                  </td>
                  <td>
                    {sale.code ? (
                      <span className="code sm">{groupCode(sale.code)}</span>
                    ) : (
                      <span className="text-muted">
                        <span className="wide-only">None. </span>
                        {STATUS[sale.status]}
                      </span>
                    )}
                  </td>
                  <td className="text-muted wide-only">
                    {timeAgo(sale.createdAt).replace(" ago", "")}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {network?.agentToHub && network.hubToIssuer && (
        <p className="small mt-5 text-muted" data-reveal>
          In the channels right now: the agent can send{" "}
          {formatUnits(network.agentToHub.local)} {network.asset}, the hub can
          forward {formatUnits(network.hubToIssuer.local)}, and{" "}
          {formatUnits(network.hubToIssuer.remote)} sits on the solar
          company&rsquo;s side.
        </p>
      )}
    </>
  );
}
