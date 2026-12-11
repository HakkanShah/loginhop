import type { Environment } from "./index";
const methods = [
	"hop",
	"google",
	"apple",
	"github",
	"passkey",
	"emailOtp",
	"magicLink",
] as const;
export type Method = (typeof methods)[number];
interface Rule {
	status: "works" | "broken" | "unknown";
	reason: string;
	verified: string;
	source: string;
}
const pending: Rule = {
	status: "unknown",
	reason: "Device evidence is pending.",
	verified: "2026-12-11",
	source: "https://github.com/HakkanShah/loginhop/issues/7",
};
const embeddedGoogle: Rule = {
	status: "broken",
	reason: "Google prohibits OAuth in embedded user agents.",
	verified: "2026-12-11",
	source:
		"https://developers.google.com/identity/protocols/oauth2/policies#browsers",
};
const hop: Rule = {
	status: "works",
	reason:
		"Approval can use another browser while the polling page stays available.",
	verified: "2026-12-11",
	source: "https://www.rfc-editor.org/rfc/rfc8628#section-3",
};
/** Choose sign-in UI from documented capabilities. Device-specific behavior can be unknown.
 * @example capabilities(detect()).recommended
 */
export function capabilities(env: Environment) {
	const embedded =
		env.engine === "android-webview" || env.engine === "wkwebview";
	const rules: Record<Method, Rule> = {
		hop: { ...hop },
		google: { ...(embedded ? embeddedGoogle : pending) },
		apple: { ...pending },
		github: { ...pending },
		passkey: { ...pending },
		emailOtp: { ...pending },
		magicLink: { ...pending },
	};
	return {
		...rules,
		recommended: methods.filter((method) => rules[method].status === "works"),
	};
}
