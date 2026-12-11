import { expect, it } from "vitest";
import { capabilities, detect } from "../src";
it.each(["Android; wv)", "iPhone AppleWebKit Mobile/1"])(
	"applies Google's embedded policy to %s",
	(ua) =>
		expect(capabilities(detect({ userAgent: ua })).google.status).toBe(
			"broken",
		),
);
it("keeps untested providers unknown and recommends cross-browser approval", () => {
	const result = capabilities(detect({ userAgent: "Firefox/125" }));
	expect(result.recommended).toEqual(["hop"]);
	for (const method of [
		"apple",
		"google",
		"github",
		"magicLink",
		"emailOtp",
		"passkey",
	] as const)
		expect(result[method].status).toBe("unknown");
});
