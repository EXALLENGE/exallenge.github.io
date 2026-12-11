import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useState } from "react";
import { CommandList } from "./CommandList.js";
import { CopyPrompt } from "./CopyPrompt.js";
import { useI18n } from "./i18n.js";
import { runQuery } from "./latency.js";
import { track } from "./track.js";
const goalIds = ["routes", "instances", "load", "pool", "version"];
export function LatencyLab({ onDone }) {
    const { lang, text } = useI18n();
    const page = text.slow;
    const [value, setValue] = useState("");
    const [submitted, setSubmitted] = useState(null);
    const [seen, setSeen] = useState([]);
    const [shownHints, setShownHints] = useState(0);
    const [action, setAction] = useState("");
    const [checked, setChecked] = useState(false);
    const shown = submitted === null ? null : runQuery(submitted, lang);
    const error = shown && "error" in shown ? shown.error : "";
    const rows = shown && !("error" in shown) ? shown.rows : [];
    const reading = shown && !("error" in shown) ? shown.reading : "";
    function submit(event) {
        event.preventDefault();
        setSubmitted(value);
        const outcome = runQuery(value, lang);
        track({ kind: "command", lang, incident: "slow", detail: value });
        if (!("error" in outcome)) {
            for (const mark of outcome.marks) {
                if (!seen.includes(mark))
                    track({ kind: "goal", lang, incident: "slow", detail: mark });
            }
            setSeen((prev) => [...new Set([...prev, ...outcome.marks])]);
        }
    }
    const restored = checked && action === "rollback";
    const done = goalIds.every((id) => seen.includes(id)) && restored;
    useEffect(() => {
        onDone(done);
    }, [done, onDone]);
    return (_jsxs(_Fragment, { children: [_jsx("p", { className: "kicker", children: page.kicker }), _jsx("h1", { children: text.problems.slow.title }), _jsxs("section", { className: "card", children: [_jsx("h2", { children: page.cardTitle }), _jsx("div", { className: "story", children: page.paragraphs.map((paragraph) => (_jsx("p", { className: "lede", children: paragraph }, paragraph))) }), _jsx("div", { className: "callout", children: page.callout }), _jsx(CopyPrompt, { text: text.prompts.slow })] }), _jsxs("section", { className: "card", id: "latency", children: [_jsx("h2", { children: page.findTitle }), _jsx("ol", { className: "goals", children: goalIds.map((id, index) => (_jsx("li", { className: seen.includes(id) ? "done" : undefined, children: _jsxs("strong", { children: [index + 1, ". ", seen.includes(id) ? text.done : "", page.goals[index]] }) }, id))) }), _jsx(CommandList, { title: page.commandsTitle, commands: page.commands }), _jsxs("form", { className: "query", onSubmit: submit, children: [_jsx("label", { className: "query-label", htmlFor: "promql", children: page.query }), _jsx("textarea", { id: "promql", value: value, spellCheck: false, onChange: (event) => setValue(event.target.value), placeholder: 'histogram_quantile(0.99, sum by (route, le) (rate(...)))' }), _jsx("button", { type: "submit", className: "primary", children: text.run })] }), error ? _jsx("p", { className: "note", children: error }) : null, rows.length > 0 ? (_jsxs("table", { className: "series", children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { children: page.series }), _jsx("th", { children: page.value })] }) }), _jsx("tbody", { children: rows.map((row) => (_jsxs("tr", { children: [_jsx("td", { children: row.labels }), _jsx("td", { children: row.value })] }, row.labels))) })] })) : null, reading ? _jsx("p", { className: "lede", children: reading }) : null, _jsx("div", { className: "row", style: { marginTop: 12 }, children: _jsx("button", { type: "button", className: "ghost", onClick: () => setShownHints((count) => Math.min(page.hints.length, count + 1)), disabled: shownHints >= page.hints.length, children: text.hint(Math.min(shownHints + 1, page.hints.length), page.hints.length) }) }), shownHints > 0 ? (_jsx("ol", { className: "brief", children: page.hints.slice(0, shownHints).map((hint) => (_jsx("li", { children: _jsx("code", { children: hint }) }, hint))) })) : null] }), _jsxs("section", { className: "card", children: [_jsx("h2", { children: page.restoreTitle }), _jsx("p", { className: "lede", children: page.restoreLede }), _jsx("fieldset", { children: ["restart", "wait", "rollback"].map((id, index) => (_jsxs("label", { children: [_jsx("input", { type: "radio", name: "restore", checked: action === id, onChange: () => { setAction(id); setChecked(false); } }), _jsx("span", { children: page.choices[index] })] }, id))) }), _jsx("button", { type: "button", className: "primary", disabled: !action, onClick: () => {
                            setChecked(true);
                            track({ kind: "choice", lang, incident: "slow", detail: action });
                        }, children: page.check }), checked && action === "restart" ? (_jsx("p", { className: "note", children: page.restartNote })) : null, checked && action === "wait" ? (_jsx("p", { className: "note", children: page.waitNote })) : null, restored ? (_jsx("p", { className: "lede", children: page.restored })) : null] })] }));
}
