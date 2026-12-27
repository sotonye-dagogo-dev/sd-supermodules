import type { ReactNode } from "react";
import type { DailyReportRecord } from "../../repositories.js";
import { AdminDenied } from "./AdminDenied.js";
import type { AdminAccessProps } from "./types.js";

export interface ReportPageProps extends AdminAccessProps {
  readonly reports: readonly DailyReportRecord[];
  readonly title?: string;
  readonly emptyMessage?: string;
}

function formatRate(rate: number): string {
  if (!Number.isFinite(rate)) return "0.00%";
  return `${(rate * 100).toFixed(2)}%`;
}

export function ReportPage(props: ReportPageProps): ReactNode {
  if (!props.allowed) {
    return <AdminDenied message={props.deniedMessage} />;
  }
  return (
    <section className="ads-admin">
      <h1 className="ads-admin-heading">{props.title ?? "Ad report"}</h1>
      {props.reports.length === 0 ? (
        <p className="ads-admin-text">{props.emptyMessage ?? "No ad events yet."}</p>
      ) : (
        <div className="ads-admin-table-wrap">
          <table className="ads-admin-table">
            <caption className="ads-admin-caption">
              Impressions, clicks, and click rate by slot and day
            </caption>
            <thead>
              <tr>
                <th scope="col">Slot</th>
                <th scope="col">Day</th>
                <th scope="col">Impressions</th>
                <th scope="col">Clicks</th>
                <th scope="col">Click rate</th>
              </tr>
            </thead>
            <tbody>
              {props.reports.map((report) => (
                <tr key={`${report.slotId}:${report.day}`}>
                  <td>{report.slotId}</td>
                  <td>{report.day}</td>
                  <td>{report.impressions}</td>
                  <td>{report.clicks}</td>
                  <td>{formatRate(report.clickRate)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
