import { describe, expect, it } from "vitest";
import { createDataKitClient, DATA_KIT_CLIENT_VERSION } from "../src/index.js";

describe("data kit client", () => {
  it("uses safe defaults", () => {
    const client = createDataKitClient();
    expect(client.version).toBe(DATA_KIT_CLIENT_VERSION);
    expect(client.baseUrl).toBe("http://localhost:8000");
    expect(client.defaultCurrency).toBe("NGN");
  });

  it("accepts host options", () => {
    const client = createDataKitClient({
      baseUrl: "https://data.example.test",
      config: { currency: "USD" },
    });
    expect(client.baseUrl).toBe("https://data.example.test");
    expect(client.defaultCurrency).toBe("USD");
  });
});
