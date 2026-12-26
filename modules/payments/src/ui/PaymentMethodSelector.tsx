"use client";

import { useId, type ReactNode } from "react";
import type { PaymentMethodId, PaymentMethodOption } from "./types.js";

export interface PaymentMethodSelectorProps {
  readonly methods: readonly PaymentMethodOption[];
  readonly selected: PaymentMethodId | undefined;
  readonly onSelect: (method: PaymentMethodId) => void;
  readonly legend?: string;
  readonly disabled?: boolean;
}

export function PaymentMethodSelector(props: PaymentMethodSelectorProps): ReactNode {
  const groupId = useId();
  const name = `${groupId}-payment-method`;
  return (
    <fieldset className="payments-fieldset payments-methods-fieldset" disabled={props.disabled}>
      <legend className="payments-legend">{props.legend ?? "Choose a payment method"}</legend>
      <div className="payments-methods">
        {props.methods.map((method) => {
          const inputId = `${groupId}-${method.id}`;
          const descriptionId = method.description ? `${inputId}-description` : undefined;
          return (
            <div className="payments-method" key={method.id}>
              <input
                className="payments-radio"
                type="radio"
                id={inputId}
                name={name}
                value={method.id}
                checked={props.selected === method.id}
                disabled={props.disabled || method.disabled === true}
                aria-describedby={descriptionId}
                onChange={() => props.onSelect(method.id)}
              />
              <label className="payments-method-label" htmlFor={inputId}>
                {method.label}
              </label>
              {method.description ? (
                <p className="payments-method-description" id={descriptionId}>
                  {method.description}
                </p>
              ) : null}
            </div>
          );
        })}
      </div>
    </fieldset>
  );
}
