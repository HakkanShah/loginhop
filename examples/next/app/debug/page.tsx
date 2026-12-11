"use client";
import { capabilities, detect } from "loginhop";
import { useEffect, useState } from "react";
export default function Debug() {
	const [details, setDetails] = useState("");
	useEffect(() => {
		const environment = detect();
		setDetails(
			JSON.stringify(
				{ environment, capabilities: capabilities(environment) },
				null,
				2,
			),
		);
	}, []);
	return (
		<>
			<h1>Browser details</h1>
			<pre>{details}</pre>
		</>
	);
}
