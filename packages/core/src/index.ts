const apps = {
	instagram: /\bInstagram/i,
	facebook: /\b(?:FBAN\/|FB_IAB\/)/i,
	tiktok: /musical_ly|Bytedance/i,
	linkedin: /LinkedInApp/i,
	x: /\bTwitter/i,
	snapchat: /Snapchat/i,
	line: /\bLine\//i,
	wechat: /MicroMessenger\//i,
	gmail: /\bGmail\//i,
};
export interface Environment {
	inApp: boolean;
	app: keyof typeof apps | "telegram" | "other" | null;
	os: "ios" | "android" | "other";
	engine:
		| "wkwebview"
		| "android-webview"
		| "sfsafariviewcontroller"
		| "custom-tabs"
		| "browser"
		| "unknown";
	confidence: "high" | "medium" | "low";
	signals: string[];
}
/** Estimate the browsing context for UI choices only. Never authorize access with this result.
 * @example detect({ userAgent: request.headers.get("user-agent") ?? "" })
 */
export function detect(input?: { userAgent: string }): Environment {
	let ua = input?.userAgent ?? "";
	let telegram = false;
	if (!input) {
		try {
			ua = globalThis.navigator?.userAgent ?? "";
			telegram =
				"TelegramWebview" in globalThis || "TelegramWebviewProxy" in globalThis;
		} catch {
			/* Sandboxed contexts can deny navigator access. */
		}
	}
	const os = /Android/i.test(ua)
		? "android"
		: /iPhone|iPad|iPod/i.test(ua)
			? "ios"
			: "other";
	const signals: string[] = [];
	let app: Environment["app"] = null;
	for (const key of Object.keys(apps) as (keyof typeof apps)[]) {
		if (apps[key].test(ua)) {
			app = key;
			signals.push(`App marker: ${key}`);
			break;
		}
	}
	if (telegram) {
		app = "telegram";
		signals.push("Telegram bridge present");
	}
	let engine: Environment["engine"] = "unknown";
	if (os === "android" && /;\s*wv\)/i.test(ua)) engine = "android-webview";
	else if (
		os === "ios" &&
		/AppleWebKit/.test(ua) &&
		/Mobile\//.test(ua) &&
		!/Safari\//.test(ua)
	)
		engine = "wkwebview";
	else if (!app && /Safari\/|Firefox\//.test(ua)) engine = "browser";
	if (engine.endsWith("webview")) app ??= "other";
	if (engine !== "unknown") signals.push(`User agent resembles ${engine}`);
	return {
		app,
		os,
		engine,
		inApp: app !== null,
		confidence:
			app && app !== "other" ? "high" : engine === "unknown" ? "low" : "medium",
		signals,
	};
}
export { capabilities, type Method } from "./rules";
