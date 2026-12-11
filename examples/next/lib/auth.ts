import { randomBytes } from "node:crypto";
import { hopPlugin } from "@loginhop/better-auth";
import { betterAuth } from "better-auth";
import { getMigrations } from "better-auth/db/migration";
import Database from "better-sqlite3";
async function initialize() {
	const database = new Database("loginhop.sqlite");
	database.exec(
		"CREATE TABLE IF NOT EXISTS localConfig (name TEXT PRIMARY KEY, value TEXT NOT NULL)",
	);
	database
		.prepare("INSERT OR IGNORE INTO localConfig VALUES ('secret', ?)")
		.run(randomBytes(32).toString("hex"));
	const row = database
		.prepare("SELECT value FROM localConfig WHERE name='secret'")
		.get() as { value: string };
	const config = {
		database,
		secret: row.value,
		baseURL: process.env.BETTER_AUTH_URL ?? "http://localhost:3000",
		rateLimit: { enabled: true },
		plugins: [
			hopPlugin({
				async sendEmail({ email, url, code }) {
					console.log(
						`Development email to ${email}\nApprove sign-in: ${url}\nCompare code: ${code}`,
					);
				},
			}),
		],
	};
	await (await getMigrations(config)).runMigrations();
	return betterAuth(config);
}
let instance: ReturnType<typeof initialize> | undefined;
export function auth() {
	instance ??= initialize().catch((error) => {
		instance = undefined;
		throw error;
	});
	return instance;
}
