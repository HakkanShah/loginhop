import type { BetterAuthClientPlugin } from "better-auth";
import { z } from "zod";
const started = z.object({
	hopId: z.string(),
	pollSecret: z.string(),
	code: z.string(),
	expiresAt: z.number(),
});
const key = "loginhop.pending";
function getActions(
	$fetch: Parameters<NonNullable<BetterAuthClientPlugin["getActions"]>>[0],
) {
	let memory: z.infer<typeof started> | null = null;
	function save(value: typeof memory) {
		memory = value;
		try {
			if (value) sessionStorage.setItem(key, JSON.stringify(value));
			else sessionStorage.removeItem(key);
		} catch {
			/* Some browsers disable storage. */
		}
	}
	function pending() {
		try {
			if (!memory) {
				const raw = sessionStorage.getItem(key);
				if (raw) memory = started.parse(JSON.parse(raw));
			}
		} catch {
			/* Discard unavailable or invalid storage. */
		}
		if (memory && memory.expiresAt <= Date.now()) save(null);
		return memory;
	}
	return {
		hop: {
			pending,
			async start(body: { email: string; resumeCode?: string }) {
				const value = started.parse(
					await $fetch("/hop/start", { method: "POST", body, throw: true }),
				);
				save(value);
				return value;
			},
			async poll(body: { hopId: string; pollSecret: string }) {
				const result = z
					.object({ status: z.enum(["pending", "consumed"]) })
					.parse(
						await $fetch("/hop/poll", {
							method: "POST",
							body,
							throw: true,
						}),
					);
				if (result.status === "consumed" && pending()?.hopId === body.hopId)
					save(null);
				return result;
			},
			async inspect(body: { hopId: string; approveToken: string }) {
				return z.object({ code: z.string(), device: z.string() }).parse(
					await $fetch("/hop/inspect", {
						method: "POST",
						body,
						throw: true,
					}),
				);
			},
			async approve(body: { hopId: string; approveToken: string }) {
				await $fetch("/hop/approve", { method: "POST", body, throw: true });
			},
		},
	};
}
/** Add hop actions to a Better Auth browser client.
 * @example createAuthClient({plugins:[hopClient()]})
 */
export function hopClient() {
	return {
		id: "loginhop",
		getActions,
	} satisfies BetterAuthClientPlugin;
}
