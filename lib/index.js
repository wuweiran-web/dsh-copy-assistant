// dsh-copy-assistant — host-side plugin entry.
//
// Injects a small DOM enhancement script into every served index.html so the
// DSH Desktop renderer (an Electron BrowserWindow loading http://127.0.0.1:<port>/)
// gets:
//   * a right-click context menu with 复制/粘贴/全选/复制图片
//   * click-to-copy and drag-to-copy for images in chat bubbles
// No bundled app files are modified; nothing here touches the model or data.
import { fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";

const name = "copy-assistant";

/** Required services: the loopback webServer route + index injection registry. */
const inject = ["webServer"];

const __dirname = dirname(fileURLToPath(import.meta.url));

/** The DOM enhancement script, shipped beside this host entry. */
function browserScript() {
	const p = join(__dirname, "script.js");
	return readFileSync(p, "utf8");
}

/**
 * Register the copy-assistant index tap: inject the enhancement <script> right
 * after the opening <head> tag of every served index.html.
 * @param ctx - Host context.
 */
function apply(ctx) {
	const disposeTap = ctx.webServer.tapIndex((html) => {
		const script = browserScript();
		return html.replace("<head>", `<head><script>${script}</script>`);
	});
	return () => {
		disposeTap();
	};
}

export { apply, inject, name };
