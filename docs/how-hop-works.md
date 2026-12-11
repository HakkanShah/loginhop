# How hop works

1. The original page submits an email address. The response includes a display code and a polling credential valid for ten minutes. The client holds them in memory and sessionStorage.
2. The mail delivery callback receives the recipient, display code and approval URL. The URL points to the application's same-origin `/approve` page.
3. The approving page reads the fragment, calls `hop.inspect`, and displays the requesting browser and code. The user compares these with the original page and clicks Approve.
4. The server marks the request approved and can sign the approving browser in. The original page polls every four seconds. A successful poll sets its own session cookie and consumes the hop.

Reloading the same tab restores the pending request if sessionStorage survives. Closing a Gmail Android browsing context may discard storage. The user can enter the earlier email and display code to request a new approval email while the earlier request is active and a slot is free. Once the request expires, start again.

## Local example

Install dependencies with `pnpm install` and run `pnpm demo`. Open the sign-in page on localhost port 3000. Enter an email address and copy the approval URL from the terminal into another browser profile. Compare the code, approve, and return to the original page. The local SQLite database persists between restarts. Set BETTER_AUTH_URL to the exact origin if you change hosts.

For Resend, replace the example's sendEmail callback with a server-side call to its emails API. Use an authenticated sender, the supplied email as the recipient, and include the URL and comparison instructions in a plain-text body. Keep the API key in a server-only environment variable. Treat delivery failures as errors. See https://resend.com/docs/api-reference/emails/send-email.
