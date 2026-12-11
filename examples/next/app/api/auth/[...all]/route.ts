import { auth } from "../../../../lib/auth";
async function handler(request: Request) {
	return (await auth()).handler(request);
}
export { handler as GET, handler as POST };
