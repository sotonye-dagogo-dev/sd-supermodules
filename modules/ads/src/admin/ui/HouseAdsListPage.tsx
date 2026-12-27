import type { ReactNode } from "react";
import type { AdRecord } from "@sd-supermodules/shared";
import { AdminDenied } from "./AdminDenied.js";
import type { AdminAccessProps } from "./types.js";

export interface HouseAdsListPageProps extends AdminAccessProps {
  readonly ads: readonly AdRecord[];
  readonly editHref?: (id: string) => string;
  readonly onEdit?: (id: string) => void;
  readonly emptyMessage?: string;
}

export function HouseAdsListPage(props: HouseAdsListPageProps): ReactNode {
  if (!props.allowed) {
    return <AdminDenied message={props.deniedMessage} />;
  }
  return (
    <section className="ads-admin">
      <h1 className="ads-admin-heading">House ads</h1>
      {props.ads.length === 0 ? (
        <p className="ads-admin-text">{props.emptyMessage ?? "No house ads yet."}</p>
      ) : (
        <div className="ads-admin-table-wrap">
          <table className="ads-admin-table">
            <caption className="ads-admin-caption">House ads</caption>
            <thead>
              <tr>
                <th scope="col">Id</th>
                <th scope="col">Slot</th>
                <th scope="col">Status</th>
                <th scope="col">Placements</th>
                <th scope="col">Priority</th>
                <th scope="col">Schedule</th>
                <th scope="col">Action</th>
              </tr>
            </thead>
            <tbody>
              {props.ads.map((ad) => (
                <tr key={ad.id}>
                  <td>{ad.id}</td>
                  <td>{ad.slotId}</td>
                  <td>{ad.status}</td>
                  <td>{(ad.placements ?? []).join(", ") || "all"}</td>
                  <td>{ad.priority ?? 0}</td>
                  <td>
                    {ad.startsAt}
                    {ad.endsAt ? ` to ${ad.endsAt}` : ""}
                  </td>
                  <td>
                    {props.editHref ? (
                      <a className="ads-admin-link" href={props.editHref(ad.id)}>
                        Edit {ad.id}
                      </a>
                    ) : props.onEdit ? (
                      <button
                        type="button"
                        className="ads-admin-button"
                        onClick={() => props.onEdit?.(ad.id)}
                      >
                        Edit {ad.id}
                      </button>
                    ) : (
                      <span className="ads-admin-text">Read only</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
