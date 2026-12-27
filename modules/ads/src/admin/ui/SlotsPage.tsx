import type { ReactNode } from "react";
import type { AdSlotRecord } from "../../repositories.js";
import { AdminDenied } from "./AdminDenied.js";
import type { AdminAccessProps } from "./types.js";

export interface SlotsPageProps extends AdminAccessProps {
  readonly slots: readonly AdSlotRecord[];
  readonly emptyMessage?: string;
}

export function SlotsPage(props: SlotsPageProps): ReactNode {
  if (!props.allowed) {
    return <AdminDenied message={props.deniedMessage} />;
  }
  return (
    <section className="ads-admin">
      <h1 className="ads-admin-heading">Ad slots</h1>
      {props.slots.length === 0 ? (
        <p className="ads-admin-text">{props.emptyMessage ?? "No ad slots yet."}</p>
      ) : (
        <div className="ads-admin-table-wrap">
          <table className="ads-admin-table">
            <caption className="ads-admin-caption">Ad slots</caption>
            <thead>
              <tr>
                <th scope="col">Id</th>
                <th scope="col">Placement</th>
                <th scope="col">State</th>
                <th scope="col">Size hints</th>
                <th scope="col">Updated</th>
              </tr>
            </thead>
            <tbody>
              {props.slots.map((slot) => (
                <tr key={slot.id}>
                  <td>{slot.id}</td>
                  <td>{slot.placement}</td>
                  <td>{slot.state ?? "empty"}</td>
                  <td>
                    {slot.sizeHints.width ?? "auto"} x {slot.sizeHints.height ?? "auto"}
                  </td>
                  <td>{slot.updatedAt}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
