import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useState } from "react";
import { useI18n } from "./i18n.js";
export function CopyPrompt({ text }) {
    const { text: ui } = useI18n();
    const [copied, setCopied] = useState(false);
    async function copy() {
        try {
            await navigator.clipboard.writeText(text);
        }
        catch {
            const area = document.createElement("textarea");
            area.value = text;
            area.setAttribute("readonly", "true");
            document.body.appendChild(area);
            area.select();
            document.execCommand("copy");
            area.remove();
        }
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2000);
    }
    return (_jsxs("div", { className: "prompt-copy", children: [_jsx("button", { type: "button", className: "ghost", onClick: () => void copy(), children: copied ? ui.copied : ui.copyPrompt }), _jsx("p", { children: ui.promptCaption })] }));
}
