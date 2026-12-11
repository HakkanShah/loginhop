# loginhop

Detect in-app browsers, choose sign-in methods, and finish email sign-in across browser sessions.

Google blocks OAuth in embedded user agents. Email links can open in a different browser with a separate cookie jar. Returning to the mail app can also close the page where sign-in started.

## Install

```sh
pnpm add loginhop
pnpm add @loginhop/better-auth better-auth
```

## Quick start

```ts
import { capabilities, detect } from "loginhop";

const environment = detect();
const methods = capabilities(environment);
for (const method of methods.recommended) {
  console.log(method, methods[method].reason);
}

const serverEnvironment = detect({ userAgent: "Mozilla/5.0" });
console.log(capabilities(serverEnvironment).google);
```

Use detection for UI choices only. Never use it for authorization or other security decisions. Read the [security model](docs/security.md) before integrating the server plugin.

Run `pnpm install && pnpm demo` from a checkout to try the SQLite example. See the [handoff walkthrough](docs/how-hop-works.md), [device capability table](docs/matrix.md), and [contributing guide](CONTRIBUTING.md).
