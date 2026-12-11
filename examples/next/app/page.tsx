"use client";
import { capabilities, detect } from "loginhop";
import { useEffect, useState } from "react";
import { client } from "../lib/client";
export default function Page() {
	const [available, setAvailable] = useState(false);
	const [pending, setPending] =
		useState<ReturnType<typeof client.hop.pending>>(null);
	const [error, setError] = useState("");
	const [busy, setBusy] = useState(false);
	const { data: session, refetch } = client.useSession();
	useEffect(() => {
		setAvailable(capabilities(detect()).recommended.includes("hop"));
		setPending(client.hop.pending());
	}, []);
	useEffect(() => {
		if (!pending) return;
		let active = true;
		let timer: ReturnType<typeof setTimeout>;
		async function poll() {
			if (!pending) return;
			try {
				const value = await client.hop.poll(pending);
				if (!active) return;
				if (value.status === "consumed") {
					setPending(null);
					await refetch();
					return;
				}
				timer = setTimeout(poll, 4000);
			} catch {
				if (active) {
					setPending(null);
					setError("Sign-in could not finish. Request another email.");
				}
			}
		}
		timer = setTimeout(poll, 4000);
		return () => {
			active = false;
			clearTimeout(timer);
		};
	}, [pending, refetch]);
	if (session)
		return (
			<>
				<h1>Signed in</h1>
				<p>{session.user.email}</p>
			</>
		);
	return (
		<>
			<h1>Sign in by email</h1>
			{pending ? (
				<p>
					Open the email, tap the link, and check the code matches{" "}
					<strong>{pending.code}</strong>.
				</p>
			) : (
				available && (
					<form
						onSubmit={async (event) => {
							event.preventDefault();
							const data = new FormData(event.currentTarget);
							setBusy(true);
							setError("");
							try {
								setPending(
									await client.hop.start({
										email: String(data.get("email")),
										resumeCode:
											String(data.get("code") ?? "").trim() || undefined,
									}),
								);
							} catch {
								setError(
									"Unable to send the approval email. Check your details and try again.",
								);
							} finally {
								setBusy(false);
							}
						}}
					>
						<label>
							Email address
							<input type="email" name="email" autoComplete="email" required />
						</label>
						<details>
							<summary>Recover a pending sign-in</summary>
							<label>
								Earlier display code
								<input name="code" maxLength={5} />
							</label>
							<p>Recovery sends a fresh email for approval.</p>
						</details>
						<p>
							<button type="submit" disabled={busy}>
								Send approval email
							</button>
						</p>
					</form>
				)
			)}
			{error && <p role="alert">{error}</p>}
		</>
	);
}
