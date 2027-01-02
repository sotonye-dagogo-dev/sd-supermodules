import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@sd-supermodules/ads/styles/ads.css";
import "@sd-supermodules/payments/styles/payments.css";
import "./styles.css";
import {
  DEFAULT_PLAYGROUND_THEME,
  resolvePlaygroundTheme,
} from "@sd-supermodules/playground-shared";
import { App } from "./App.js";

const container = document.getElementById("root");
if (!container) {
  throw new Error("Root element is missing.");
}

const root = document.documentElement;
root.dataset.playgroundTheme = DEFAULT_PLAYGROUND_THEME.id;
root.dataset.theme = "light";
const initialTheme = resolvePlaygroundTheme(DEFAULT_PLAYGROUND_THEME, "light");
for (const [name, value] of Object.entries(initialTheme.tokens)) {
  root.style.setProperty(name, value);
}

function waitForStylesheet(link: HTMLLinkElement): Promise<void> {
  if (link.sheet) {
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    let settled = false;
    const finish = (): void => {
      if (settled) return;
      settled = true;
      resolve();
    };
    link.addEventListener("load", finish, { once: true });
    link.addEventListener("error", finish, { once: true });
    window.setTimeout(finish, 3000);
  });
}

const stylesheets = Array.from(
  document.querySelectorAll<HTMLLinkElement>('link[rel="stylesheet"]'),
);
void Promise.all(stylesheets.map(waitForStylesheet)).then(() => {
  createRoot(container).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
});
