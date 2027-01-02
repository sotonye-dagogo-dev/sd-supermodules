import { describe, expect, it } from "vitest";
import {
  PLAYGROUND_THEMES,
  getPlaygroundTheme,
  hostThemeValues,
  renderHostThemeCss,
  renderPlaygroundThemeCss,
} from "../src/index.js";

describe("playground themes", () => {
  it("renders light and dark blocks for a fake host theme", () => {
    const css = renderHostThemeCss(getPlaygroundTheme("host-b"));
    expect(css).toContain('data-playground-theme="host-b"');
    expect(css).toContain("--color-accent");
    expect(css).toContain('data-theme="dark"');
  });

  it("renders module theme CSS with a namespaced selector", () => {
    const css = renderPlaygroundThemeCss(getPlaygroundTheme("host-a"));
    expect(css).toContain(':root[data-playground-theme="host-a"]');
    expect(css).toContain("--color-primary");
  });

  it("returns copied host values for each mode", () => {
    const values = hostThemeValues(getPlaygroundTheme("host-a"), "dark");
    expect(values["--color-canvas"]).toBe("#14110f");
    values["--color-canvas"] = "changed";
    expect(getPlaygroundTheme("host-a").dark["--color-canvas"]).toBe("#14110f");
    expect(PLAYGROUND_THEMES.length).toBe(3);
  });
});
