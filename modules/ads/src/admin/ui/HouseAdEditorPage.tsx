"use client";

import { useId, type FormEvent, type ReactNode } from "react";
import type { AdRecord, AdTargeting } from "@sd-supermodules/shared";
import { AD_PLACEMENT_TYPES } from "../../types.js";
import { AdminDenied } from "./AdminDenied.js";
import type { AdminAccessProps } from "./types.js";

export interface HouseAdEditorPageProps extends AdminAccessProps {
  readonly ad?: AdRecord | null;
  readonly onSave?: (ad: AdRecord) => void | Promise<void>;
  readonly onCancel?: () => void;
  readonly saving?: boolean;
}

function splitList(value: FormDataEntryValue | null): string[] | undefined {
  if (typeof value !== "string") return undefined;
  const items = value
    .split(",")
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
  return items.length > 0 ? items : undefined;
}

function optionalString(value: FormDataEntryValue | null): string | undefined {
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function buildTargeting(form: FormData): AdTargeting | undefined {
  const pages = splitList(form.get("targetingPages"));
  const categories = splitList(form.get("targetingCategories"));
  const locales = splitList(form.get("targetingLocales"));
  if (!pages && !categories && !locales) return undefined;
  return {
    ...(pages ? { pages } : {}),
    ...(categories ? { categories } : {}),
    ...(locales ? { locales } : {}),
  };
}

function parsePriority(value: FormDataEntryValue | null): number {
  if (typeof value !== "string" || value.trim().length === 0) return 0;
  const parsed = Number.parseInt(value, 10);
  return Number.isInteger(parsed) ? parsed : 0;
}

function buildAd(form: FormData, existing: AdRecord | null | undefined): AdRecord {
  const id = String(form.get("id") ?? existing?.id ?? "").trim();
  const slotId = String(form.get("slotId") ?? "").trim();
  const status = String(form.get("status") ?? "draft");
  const creativeUrl = optionalString(form.get("creativeUrl"));
  const targetUrl = optionalString(form.get("targetUrl"));
  const headline = optionalString(form.get("headline"));
  const body = optionalString(form.get("body"));
  const altText = optionalString(form.get("altText"));
  const endsAt = optionalString(form.get("endsAt"));
  const placements = form
    .getAll("placements")
    .filter((value): value is string => typeof value === "string" && value.length > 0);
  const targeting = buildTargeting(form);
  const record: AdRecord = {
    id,
    slotId,
    provider: "house",
    status: status as AdRecord["status"],
    startsAt: String(form.get("startsAt") ?? ""),
    ...(endsAt === undefined ? {} : { endsAt }),
    ...(creativeUrl === undefined ? {} : { creativeUrl }),
    ...(targetUrl === undefined ? {} : { targetUrl }),
    creativeType: form.get("creativeType") === "image" ? "image" : "text",
    ...(headline === undefined ? {} : { headline }),
    ...(body === undefined ? {} : { body }),
    ...(altText === undefined ? {} : { altText }),
    ...(placements.length > 0 ? { placements } : {}),
    priority: parsePriority(form.get("priority")),
    ...(targeting === undefined ? {} : { targeting }),
    ...(existing?.createdAt === undefined ? {} : { createdAt: existing.createdAt }),
  };
  return record;
}

export function HouseAdEditorPage(props: HouseAdEditorPageProps): ReactNode {
  const prefix = useId();
  if (!props.allowed) {
    return <AdminDenied message={props.deniedMessage} />;
  }
  const ad = props.ad ?? null;
  const fieldId = (name: string): string => `${prefix}-${name}`;
  const onSubmit = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const record = buildAd(new FormData(event.currentTarget), ad);
    void props.onSave?.(record);
  };

  return (
    <section className="ads-admin">
      <h1 className="ads-admin-heading">{ad ? `Edit house ad ${ad.id}` : "New house ad"}</h1>
      <form className="ads-admin-form" onSubmit={onSubmit} noValidate>
        <div className="ads-admin-field">
          <label className="ads-admin-label" htmlFor={fieldId("id")}>
            Ad id
          </label>
          <input
            id={fieldId("id")}
            name="id"
            className="ads-admin-input"
            defaultValue={ad?.id ?? ""}
            readOnly={ad !== null}
            required
          />
        </div>
        <div className="ads-admin-field">
          <label className="ads-admin-label" htmlFor={fieldId("slotId")}>
            Slot id
          </label>
          <input
            id={fieldId("slotId")}
            name="slotId"
            className="ads-admin-input"
            defaultValue={ad?.slotId ?? ""}
            required
          />
          <p className="ads-admin-help">Use * for every slot.</p>
        </div>
        <div className="ads-admin-field">
          <label className="ads-admin-label" htmlFor={fieldId("status")}>
            Status
          </label>
          <select
            id={fieldId("status")}
            name="status"
            className="ads-admin-select"
            defaultValue={ad?.status ?? "draft"}
          >
            <option value="draft">Draft</option>
            <option value="active">Active</option>
            <option value="paused">Paused</option>
            <option value="ended">Ended</option>
          </select>
        </div>
        <div className="ads-admin-field">
          <label className="ads-admin-label" htmlFor={fieldId("creativeType")}>
            Creative type
          </label>
          <select
            id={fieldId("creativeType")}
            name="creativeType"
            className="ads-admin-select"
            defaultValue={ad?.creativeType ?? (ad?.creativeUrl ? "image" : "text")}
          >
            <option value="text">Text</option>
            <option value="image">Image</option>
          </select>
        </div>
        <div className="ads-admin-field">
          <label className="ads-admin-label" htmlFor={fieldId("headline")}>
            Headline
          </label>
          <input
            id={fieldId("headline")}
            name="headline"
            className="ads-admin-input"
            defaultValue={ad?.headline ?? ""}
          />
        </div>
        <div className="ads-admin-field">
          <label className="ads-admin-label" htmlFor={fieldId("body")}>
            Body
          </label>
          <textarea
            id={fieldId("body")}
            name="body"
            className="ads-admin-textarea"
            defaultValue={ad?.body ?? ""}
            rows={3}
          />
        </div>
        <div className="ads-admin-field">
          <label className="ads-admin-label" htmlFor={fieldId("creativeUrl")}>
            Creative image URL
          </label>
          <input
            id={fieldId("creativeUrl")}
            name="creativeUrl"
            type="url"
            className="ads-admin-input"
            defaultValue={ad?.creativeUrl ?? ""}
          />
        </div>
        <div className="ads-admin-field">
          <label className="ads-admin-label" htmlFor={fieldId("altText")}>
            Image alt text
          </label>
          <input
            id={fieldId("altText")}
            name="altText"
            className="ads-admin-input"
            defaultValue={ad?.altText ?? ""}
          />
        </div>
        <div className="ads-admin-field">
          <label className="ads-admin-label" htmlFor={fieldId("targetUrl")}>
            Target URL
          </label>
          <input
            id={fieldId("targetUrl")}
            name="targetUrl"
            type="url"
            className="ads-admin-input"
            defaultValue={ad?.targetUrl ?? ""}
          />
        </div>
        <div className="ads-admin-field">
          <label className="ads-admin-label" htmlFor={fieldId("startsAt")}>
            Starts at
          </label>
          <input
            id={fieldId("startsAt")}
            name="startsAt"
            type="datetime-local"
            className="ads-admin-input"
            defaultValue={ad?.startsAt ?? ""}
            required
          />
        </div>
        <div className="ads-admin-field">
          <label className="ads-admin-label" htmlFor={fieldId("endsAt")}>
            Ends at
          </label>
          <input
            id={fieldId("endsAt")}
            name="endsAt"
            type="datetime-local"
            className="ads-admin-input"
            defaultValue={ad?.endsAt ?? ""}
          />
        </div>
        <div className="ads-admin-field">
          <label className="ads-admin-label" htmlFor={fieldId("priority")}>
            Priority
          </label>
          <input
            id={fieldId("priority")}
            name="priority"
            type="number"
            step="1"
            className="ads-admin-input"
            defaultValue={ad?.priority ?? 0}
          />
        </div>
        <fieldset className="ads-admin-fieldset">
          <legend className="ads-admin-legend">Placements</legend>
          <div className="ads-admin-checks">
            {AD_PLACEMENT_TYPES.map((placement) => (
              <label className="ads-admin-check" key={placement}>
                <input
                  type="checkbox"
                  name="placements"
                  value={placement}
                  defaultChecked={ad?.placements?.includes(placement) ?? false}
                />
                <span>{placement}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <div className="ads-admin-field">
          <label className="ads-admin-label" htmlFor={fieldId("targetingPages")}>
            Target pages
          </label>
          <input
            id={fieldId("targetingPages")}
            name="targetingPages"
            className="ads-admin-input"
            defaultValue={ad?.targeting?.pages?.join(", ") ?? ""}
          />
          <p className="ads-admin-help">Comma separated paths. Empty matches all.</p>
        </div>
        <div className="ads-admin-field">
          <label className="ads-admin-label" htmlFor={fieldId("targetingCategories")}>
            Target categories
          </label>
          <input
            id={fieldId("targetingCategories")}
            name="targetingCategories"
            className="ads-admin-input"
            defaultValue={ad?.targeting?.categories?.join(", ") ?? ""}
          />
        </div>
        <div className="ads-admin-field">
          <label className="ads-admin-label" htmlFor={fieldId("targetingLocales")}>
            Target locales
          </label>
          <input
            id={fieldId("targetingLocales")}
            name="targetingLocales"
            className="ads-admin-input"
            defaultValue={ad?.targeting?.locales?.join(", ") ?? ""}
          />
        </div>
        <div className="ads-admin-actions">
          <button
            type="submit"
            className="ads-admin-button ads-admin-button--primary"
            disabled={props.saving === true || props.onSave === undefined}
          >
            Save house ad
          </button>
          {props.onCancel ? (
            <button type="button" className="ads-admin-button" onClick={props.onCancel}>
              Cancel
            </button>
          ) : null}
        </div>
      </form>
    </section>
  );
}
