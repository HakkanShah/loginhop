import type { ReactNode } from "react";
import "./style.css";
export default function Layout({ children }: { children: ReactNode }) {
	return (
		<html lang="en">
			<body>
				<header>
					loginhop <a href="/debug">Browser details</a>
				</header>
				<main>{children}</main>
			</body>
		</html>
	);
}
