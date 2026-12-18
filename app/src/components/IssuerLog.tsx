"use client";

import { daysLabel, formatUnits, timeAgo } from "@/lib/format";
import { groupCode } from "@/lib/preimage";
import type { IssuerDashboard } from "@/lib/types";

const STATUS: Record<string, string> = {
  paid: "Paid",
  open: "Awaiting payment",
  cancelled: "Withdrawn unpaid",
  expired: "Expired unpaid",
};

export default function IssuerLog({ data }: { data: IssuerDashboard | null }) {
  if (!data) return <p className="text-mist">Loading the issuer&rsquo;s records.</p>;
  const { totals, sales, asset } = data;

  return (
    <div>
      <dl className="grid grid-cols-3 gap-4">
        <div>
          <dt className="text-sm text-mist">Collected</dt>
          <dd className="text-2xl font-bold tabular-nums">
            {formatUnits(totals.revenue)} <span className="text-sm font-medium text-mist">{asset}</span>
          </dd>
        </div>
        <div>
          <dt className="text-sm text-mist">Days of light sold</dt>
          <dd className="text-2xl font-bold tabular-nums">{totals.daysSold}</dd>
        </div>
        <div>
          <dt className="text-sm text-mist">Kits registered</dt>
          <dd className="text-2xl font-bold tabular-nums">{totals.devices}</dd>
        </div>
      </dl>

      {sales.length === 0 ? (
        <p className="mt-5 text-mist">No sales yet. The first one you make shows up here.</p>
      ) : (
        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[26rem] text-left text-sm whitespace-nowrap">
            <thead className="text-mist">
              <tr className="border-b border-line">
                <th className="py-2 pr-3 font-medium">Kit</th>
                <th className="py-2 pr-3 font-medium">Bundle</th>
                <th className="py-2 pr-3 text-right font-medium">Price</th>
                <th className="py-2 pr-3 font-medium">Code released</th>
                <th className="py-2 font-medium">Age</th>
              </tr>
            </thead>
            <tbody>
              {sales.slice(0, 8).map((sale) => (
                <tr key={sale.paymentHash} className="border-b border-line/50">
                  <td className="py-2 pr-3">{sale.serial}</td>
                  <td className="py-2 pr-3">{daysLabel(sale.days)}</td>
                  <td className="py-2 pr-3 text-right tabular-nums">{formatUnits(sale.amount)}</td>
                  <td className="py-2 pr-3">
                    {sale.code ? (
                      <>
                        <span className="font-lcd text-lg leading-none text-lamp">{groupCode(sale.code)}</span> <span className="text-ok">paid</span>
                      </>
                    ) : (
                      <span className="text-mist">None. {STATUS[sale.status]}</span>
                    )}
                  </td>
                  <td className="py-2 text-mist">{timeAgo(sale.createdAt).replace(" ago", "")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
