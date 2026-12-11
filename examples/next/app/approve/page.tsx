"use client";
import { useEffect, useState } from "react";
import { client } from "../../lib/client";
export default function Approve() {
	const [request, setRequest] = useState<{
		hopId: string;
		approveToken: string;
		code: string;
		device: string;
	} | null>(null);
	const [message, setMessage] = useState("Checking request…");
	useEffect(() => {
		const hash = new URLSearchParams(location.hash.slice(1));
		const body = {
			hopId: hash.get("hopId") ?? "",
			approveToken: hash.get("approveToken") ?? "",
		};
		client.hop
			.inspect(body)
			.then((info) => {
				setRequest({ ...body, ...info });
				setMessage("");
			})
			.catch(() => setMessage("This request is unavailable."));
	}, []);
	return (
		<>
			<h1>Approve sign-in</h1>
			{request && (
				<>
					<p>
						Approve only if your original sign-in page shows{" "}
						<strong>{request.code}</strong>.
					</p>
					<p>
						Requesting browser
						<br />
						{request.device}
					</p>
					<button
						type="button"
						onClick={async () => {
							setRequest(null);
							try {
								await client.hop.approve(request);
								setMessage("Approved. Return to the original page.");
							} catch {
								setMessage("Approval failed. Request a new email.");
							}
						}}
					>
						Approve sign-in
					</button>
				</>
			)}
			<output>{message}</output>
		</>
	);
}
