import { afterEach, expect, it, vi } from "vitest";
import { detect } from "../src";
import fixtures from "./fixtures/mobile.json";
afterEach(() => vi.unstubAllGlobals());
for (const fixture of fixtures) {
	it(`recognizes ${fixture.app} on ${fixture.os}`, () => {
		vi.stubGlobal("navigator", { userAgent: fixture.userAgent });
		if (fixture.app === "telegram") vi.stubGlobal("TelegramWebviewProxy", {});
		expect(detect()).toMatchObject({
			app: fixture.app,
			os: fixture.os,
			inApp: true,
		});
	});
}
it("handles missing navigator", () => {
	vi.stubGlobal("navigator", undefined);
	expect(detect().confidence).toBe("low");
});
it("uses only supplied input on the server", () => {
	vi.stubGlobal("TelegramWebviewProxy", {});
	expect(detect({ userAgent: "Firefox/123" }).app).toBeNull();
});
