import { readFileSync, writeFileSync } from "node:fs";
import Ajv from "ajv";
import addFormats from "ajv-formats";
import type rows from "../matrix/matrix.json";
const ajv = new Ajv({ allErrors: true, strictRequired: false });
addFormats(ajv);
const validate = ajv.compile<typeof rows>(
	JSON.parse(readFileSync("matrix/schema.json", "utf8")),
);
const data: unknown = JSON.parse(readFileSync("matrix/matrix.json", "utf8"));
if (!validate(data)) throw Error(ajv.errorsText(validate.errors));
if (new Set(data.map((row) => row.id)).size !== data.length)
	throw Error("Matrix IDs must be unique.");
const formatCell = (cell: string | null) =>
	String(cell ?? "—")
		.replaceAll("&", "&amp;")
		.replaceAll("<", "&lt;")
		.replaceAll("|", "&#124;")
		.replace(/[\r\n]+/g, " ");
const lines = [
	"# Device test matrix",
	"",
	"Untested rows are open requests for device testing.",
	"",
	"| ID | App | App version | OS | OS version | Device | Method | Result | Notes | Tester | Date |",
	"| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |",
	...data.map(
		(row) =>
			`| ${[row.id, row.app, row.appVersion, row.os, row.osVersion, row.device, row.method, row.result, row.notes, row.testedBy, row.testedOn].map(formatCell).join(" | ")} |`,
	),
	"",
];
writeFileSync("docs/matrix.md", lines.join("\n"));
