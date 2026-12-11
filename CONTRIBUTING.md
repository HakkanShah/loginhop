Use Node 20+ and pnpm. Run `pnpm install`, then `pnpm lint && pnpm typecheck && pnpm test && pnpm build && pnpm size`. Submit device results with the matrix report issue template. Include the app and OS versions and describe the sign-in outcome.

## Device testing

Open the example's `/debug` route in the named app. Record its exact version, OS version, device model, method attempted, observed result, test date, and your GitHub handle. Describe which browser obtained the session. Redact email addresses, tokens and cookies. Submit a matrix report or update `matrix/matrix.json` in a pull request. Preserve earlier observations with distinct IDs. Run `pnpm matrix:docs` and commit the resulting table.

## Releases

Run `pnpm exec changeset` for a public package change. Apply pending notes with `pnpm exec changeset version`. Review the package versions and changelogs together. The publish workflow accepts a version tag matching both manifests. Before tagging, the maintainer must configure npm trusted publishing for both package names, this repository, and the publish.yml workflow.
