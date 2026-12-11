import {
	createHash,
	randomBytes,
	randomInt,
	timingSafeEqual,
} from "node:crypto";
import { APIError, type BetterAuthPlugin } from "better-auth";
import { createAuthEndpoint } from "better-auth/api";
import { setSessionCookie } from "better-auth/cookies";
import { z } from "zod";
type Context = Parameters<typeof setSessionCookie>[0];
const model = "loginHop";
const lifetime = 600_000;
const token = () => randomBytes(32).toString("base64url");
const digest = (s: string) => createHash("sha256").update(s).digest("hex");
const matches = (value: string, hash: string) =>
	timingSafeEqual(Buffer.from(digest(value), "hex"), Buffer.from(hash, "hex"));
const idBody = z.object({ hopId: z.string().length(43) });
const approveBody = idBody.extend({ approveToken: z.string().length(43) });
interface RecordData {
	id: string;
	hopId: string;
	email: string;
	slot: string;
	approveHash: string;
	pollHash: string;
	code: string;
	device: string;
	expiresAt: Date;
	approved: boolean;
}
function reject(): never {
	throw new APIError("BAD_REQUEST", {
		message: "This sign-in request is unavailable.",
	});
}
function sameOrigin(ctx: Context) {
	if (ctx.headers?.get("origin") !== new URL(ctx.context.baseURL).origin)
		throw new APIError("FORBIDDEN", {
			message: "Sign-in requires a same-origin request.",
		});
}
async function lookup(ctx: Context, hopId: string) {
	const row = await ctx.context.adapter.findOne<RecordData>({
		model,
		where: [{ field: "hopId", value: hopId }],
	});
	if (!row || !(new Date(row.expiresAt).getTime() > Date.now())) reject();
	return row;
}
async function session(ctx: Context, email: string) {
	const db = ctx.context.internalAdapter;
	const existing = await db.findUserByEmail(email);
	if (existing && !existing.user.emailVerified)
		throw new APIError("FORBIDDEN", {
			message: "Verify the existing account before signing in.",
		});
	const user =
		existing?.user ??
		(await db.createUser(
			{ email, emailVerified: true, name: email.split("@")[0] ?? "" },
			{ method: "loginhop" },
		));
	const session = await db.createSession(user.id);
	await setSessionCookie(ctx, { session, user });
}
interface Options {
	sendEmail(message: {
		email: string;
		url: string;
		code: string;
	}): Promise<void>;
	signInApprover?: boolean;
}
/** Register email handoff endpoints and the loginHop adapter model.
 * @example hopPlugin({sendEmail: deliverApprovalEmail})
 */
export function hopPlugin(options: Options): BetterAuthPlugin {
	return {
		id: "loginhop",
		schema: {
			loginHop: {
				fields: {
					hopId: { type: "string", unique: true },
					slot: { type: "string", unique: true },
					email: { type: "string", index: true },
					approveHash: { type: "string" },
					pollHash: { type: "string" },
					code: { type: "string" },
					device: { type: "string" },
					approved: { type: "boolean" },
					expiresAt: { type: "date", index: true },
				},
			},
		},
		rateLimit: [
			{ pathMatcher: (p) => p === "/hop/start", window: 60, max: 5 },
			{
				pathMatcher: (p) => p.startsWith("/hop/") && p !== "/hop/start",
				window: 60,
				max: 30,
			},
		],
		endpoints: {
			hopStart: createAuthEndpoint(
				"/hop/start",
				{
					method: "POST",
					body: z.object({
						email: z.email().max(254),
						resumeCode: z.string().length(5).optional(),
					}),
				},
				async (ctx) => {
					sameOrigin(ctx);
					const email = ctx.body.email.trim().toLowerCase();
					const adapter = ctx.context.adapter;
					await adapter.deleteMany({
						model,
						where: [{ field: "expiresAt", operator: "lte", value: new Date() }],
					});
					if (ctx.body.resumeCode) {
						const old = await adapter.findOne<RecordData>({
							model,
							where: [
								{ field: "email", value: email },
								{ field: "code", value: ctx.body.resumeCode.toUpperCase() },
							],
						});
						if (!old) reject();
					}
					const pollSecret = token();
					const approveToken = token();
					const hopId = token();
					const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
					const letters = Array.from({ length: 4 }, () =>
						alphabet.charAt(randomInt(alphabet.length)),
					).join("");
					const code = `${letters.slice(0, 2)}-${letters.slice(2)}`;
					const expiresAt = new Date(Date.now() + lifetime);
					let created = false;
					for (let i = 0; i < 5; i++) {
						const slot = `${digest(email)}-${i}`;
						if (
							await adapter.findOne({
								model,
								where: [{ field: "slot", value: slot }],
							})
						)
							continue;
						try {
							await adapter.create({
								model,
								data: {
									hopId,
									slot,
									email,
									approveHash: digest(approveToken),
									pollHash: digest(pollSecret),
									code,
									device: (
										ctx.headers?.get("user-agent") ?? "Unknown device"
									).slice(0, 200),
									approved: false,
									expiresAt,
								},
							});
							created = true;
							break;
						} catch (error) {
							if (
								!(await adapter.findOne({
									model,
									where: [{ field: "slot", value: slot }],
								}))
							)
								throw error;
						}
					}
					if (!created)
						throw new APIError("TOO_MANY_REQUESTS", {
							message: "Please try again later.",
						});
					const url = new URL("/approve", ctx.context.baseURL);
					url.hash = new URLSearchParams({ hopId, approveToken }).toString();
					try {
						await options.sendEmail({ email, url: url.href, code });
					} catch (error) {
						await adapter.deleteMany({
							model,
							where: [{ field: "hopId", value: hopId }],
						});
						throw error;
					}
					return ctx.json({
						hopId,
						pollSecret,
						code,
						expiresAt: expiresAt.getTime(),
					});
				},
			),
			hopInspect: createAuthEndpoint(
				"/hop/inspect",
				{ method: "POST", body: approveBody },
				async (ctx) => {
					sameOrigin(ctx);
					const row = await lookup(ctx, ctx.body.hopId);
					if (row.approved || !matches(ctx.body.approveToken, row.approveHash))
						reject();
					return ctx.json({ code: row.code, device: row.device });
				},
			),
			hopApprove: createAuthEndpoint(
				"/hop/approve",
				{ method: "POST", body: approveBody },
				async (ctx) => {
					sameOrigin(ctx);
					const row = await lookup(ctx, ctx.body.hopId);
					if (!matches(ctx.body.approveToken, row.approveHash)) reject();
					const count = await ctx.context.adapter.updateMany({
						model,
						where: [
							{ field: "id", value: row.id },
							{ field: "approved", value: false },
							{ field: "expiresAt", operator: "gt", value: new Date() },
						],
						update: { approved: true },
					});
					if (count !== 1) reject();
					if (options.signInApprover !== false) await session(ctx, row.email);
					return ctx.json({ approved: true });
				},
			),
			hopPoll: createAuthEndpoint(
				"/hop/poll",
				{
					method: "POST",
					body: idBody.extend({ pollSecret: z.string().length(43) }),
				},
				async (ctx) => {
					sameOrigin(ctx);
					const row = await lookup(ctx, ctx.body.hopId);
					if (!matches(ctx.body.pollSecret, row.pollHash)) reject();
					if (!row.approved) return ctx.json({ status: "pending" });
					const count = await ctx.context.adapter.deleteMany({
						model,
						where: [
							{ field: "id", value: row.id },
							{ field: "approved", value: true },
							{ field: "expiresAt", operator: "gt", value: new Date() },
						],
					});
					if (count !== 1) reject();
					await session(ctx, row.email);
					return ctx.json({ status: "consumed" });
				},
			),
		},
	};
}
