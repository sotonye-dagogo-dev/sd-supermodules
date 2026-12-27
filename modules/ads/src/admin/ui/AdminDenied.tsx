import type { ReactNode } from "react";
import { DEFAULT_DENIED_MESSAGE } from "./types.js";

export function AdminDenied(props: { readonly message?: string | undefined }): ReactNode {
  return (
    <section className="ads-admin ads-admin--denied" role="alert">
      <h1 className="ads-admin-heading">Access denied</h1>
      <p className="ads-admin-text">{props.message ?? DEFAULT_DENIED_MESSAGE}</p>
    </section>
  );
}
