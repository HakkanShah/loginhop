import { hopClient } from "@loginhop/better-auth/client";
import { createAuthClient } from "better-auth/react";
export const client = createAuthClient({ plugins: [hopClient()] });
