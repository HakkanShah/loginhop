# Security model

The polling browser and the mailbox are separate principals. Support requires TLS, a trusted origin, Better Auth session cookies, a database enforcing unique indexes and an adapter returning accurate conditional write counts. Run the Better Auth migrations before accepting requests. Enable Better Auth rate limiting and choose shared rate-limit storage in a multi-instance deployment. Trust forwarded IP headers only from your reverse proxy.

## What approval means

Approval authorizes the browser that initiated the request to sign in to the email account. Someone can request an email for another person. Compare the display code with the original page and check the requesting browser before approving. A code copied from the email or relayed by someone else provides no assurance of intent. Browser details are self-reported. If you did not initiate the request, close the page.

## Request and token handling

Every endpoint checks the Origin header against the configured origin. Approval requires an explicit POST. A mail scanner fetching the page cannot approve by GET. The approval token travels in a URL fragment. The page reads it and sends it to the API. An email scanner with script execution and interaction or anyone who controls the mailbox can exercise that authority.

The server generates independent 256-bit secrets for polling and approval, stores SHA-256 hashes, and uses constant-time digest comparisons. A conditional update accepts one approval. A conditional delete allows one polling exchange. Expiry is checked again in the write predicate. A lost response after consumption requires a fresh hop. The approver receives a separate cookie by default. Disable this with `signInApprover: false`.

Same-origin scripts can read sessionStorage. Keep scripts on both pages trustworthy and exclude approval links, cookies, secrets and request bodies from logs and analytics. The demo prints mail to its local console for development only.

## Abuse and recovery

Starts use the same response shape for existing and new accounts. Five unique database slots per normalized email bound concurrent requests. The quota can reveal recent sign-in activity. Per-IP start and poll limits reduce abuse. Distributed email flooding still calls for delivery-side limits. Email plus a short display code can initiate a fresh challenge and cannot claim an approved session. Existing unverified accounts must complete account verification separately.
