import { createHash, randomBytes } from "node:crypto";
import { betterAuth } from "better-auth";
import { getMigrations } from "better-auth/db/migration";
import DatabaseSync from "better-sqlite3";
import { expect, it } from "vitest";
import { hopPlugin } from "../src";
async function setup(rate = false, signInApprover = true) {
	const database = new DatabaseSync(":memory:");
	const origin = "http://localhost:3100";
	const messages = [];
	const config = {
		database,
		baseURL: origin,
		secret: randomBytes(32).toString("hex"),
		rateLimit: { enabled: rate },
		plugins: [
			hopPlugin({
				sendEmail: async (m) => {
					messages.push(m);
				},
				signInApprover,
			}),
		],
	};
	await (await getMigrations(config)).runMigrations();
	const auth = betterAuth(config);
	const call = (path, body, from = origin, method = "POST") =>
		auth.handler(
			new Request(`${origin}/api/auth/hop/${path}`, {
				method,
				headers: {
					origin: from,
					"content-type": "application/json",
					"x-forwarded-for": "127.0.0.1",
				},
				body: method === "GET" ? undefined : JSON.stringify(body),
			}),
		);
	async function start() {
		const res = await call("start", { email: "test@example.org" });
		expect(res.status).toBe(200);
		const value = await res.json();
		const approval = Object.fromEntries(
			new URLSearchParams(new URL(messages.at(-1).url).hash.slice(1)),
		);
		return { approval, value };
	}
	return { database, call, start };
}
it("hashes independent 32-byte credentials and limits their lifetime", async () => {
	const { database, start } = await setup();
	const before = Date.now();
	const { value, approval } = await start();
	const row = database.prepare("select * from loginHop").get();
	for (const [raw, hash] of [
		[value.pollSecret, row.pollHash],
		[approval.approveToken, row.approveHash],
	]) {
		expect(Buffer.from(raw, "base64url")).toHaveLength(32);
		expect(createHash("sha256").update(raw).digest("hex")).toBe(hash);
		expect(JSON.stringify(row)).not.toContain(raw);
	}
	expect(value.expiresAt).toBeGreaterThanOrEqual(before + 600000);
	expect(value.expiresAt).toBeLessThanOrEqual(Date.now() + 600000);
});
it("requires an explicit same-origin approval, then allows exactly one cookie exchange", async () => {
	const { call, start } = await setup();
	const { value, approval } = await start();
	expect((await call("approve", approval, undefined, "GET")).ok).toBe(false);
	expect((await call("approve", approval, "https://other.example")).ok).toBe(
		false,
	);
	expect((await call("inspect", approval)).headers.has("set-cookie")).toBe(
		false,
	);
	expect((await (await call("poll", value)).json()).status).toBe("pending");
	expect(
		(await call("approve", { ...approval, approveToken: value.pollSecret })).ok,
	).toBe(false);
	const approved = await call("approve", approval);
	expect(approved.headers.get("set-cookie")).toContain("session_token");
	expect((await call("approve", approval)).ok).toBe(false);
	expect(
		(await call("poll", { ...value, pollSecret: approval.approveToken })).ok,
	).toBe(false);
	const polls = await Promise.all([call("poll", value), call("poll", value)]);
	expect(polls.filter((r) => r.headers.has("set-cookie"))).toHaveLength(1);
	expect((await call("poll", value)).ok).toBe(false);
});
it("rejects expired requests for approval and polling", async () => {
	const { start, database, call } = await setup();
	const { approval, value } = await start();
	database.exec("update loginHop set expiresAt = '2000-01-01T00:00:00.000Z'");
	for (const [path, body] of [
		["approve", approval],
		["poll", value],
	])
		expect((await call(path, body)).ok).toBe(false);
});
it("caps each email at five active requests", async () => {
	const { start, call } = await setup();
	for (let i = 0; i < 5; i++) await start();
	expect((await call("start", { email: "TEST@example.org" })).status).toBe(429);
});
it("can leave the approving browser signed out", async () => {
	const { start, call } = await setup(false, false);
	const { approval } = await start();
	const r = await call("approve", approval);
	expect(r.ok).toBe(true);
	expect(r.headers.has("set-cookie")).toBe(false);
});
it("rate limits repeated starts and polls", async () => {
	const { call, start } = await setup(true);
	const { value } = await start();
	for (let i = 0; i < 4; i++)
		await call("start", { email: `user${i}@example.org` });
	expect((await call("start", { email: "more@example.org" })).status).toBe(429);
	for (let i = 0; i < 30; i++) await call("poll", value);
	expect((await call("poll", value)).status).toBe(429);
});
it("requires fresh email approval when the polling credential was lost", async () => {
	const { call, start } = await setup();
	const { approval, value } = await start();
	await call("approve", approval);
	const email = "test@example.org";
	expect((await call("start", { email, resumeCode: "00-00" })).status).toBe(
		400,
	);
	const replacement = await (
		await call("start", { email, resumeCode: value.code })
	).json();
	expect(replacement.pollSecret).not.toBe(value.pollSecret);
	expect((await (await call("poll", replacement)).json()).status).toBe(
		"pending",
	);
	expect(
		(
			await call("poll", {
				hopId: value.hopId,
				pollSecret: replacement.pollSecret,
			})
		).status,
	).toBe(400);
});
