import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useRef, useState } from "react";
import { CommandList } from "./CommandList.js";
import { CopyPrompt } from "./CopyPrompt.js";
import { createHost, goalsFor, runHost } from "./host.js";
import { useI18n } from "./i18n.js";
import { track } from "./track.js";
export function HostLab({ focus, onDisk, onCpu, }) {
    const { text } = useI18n();
    const page = text.host;
    return (_jsxs(_Fragment, { children: [_jsxs("div", { hidden: focus !== "disk", children: [_jsx("p", { className: "kicker", children: page.kicker }), _jsx("h1", { children: page.title }), _jsx(Method, {}), _jsx(HostTerminal, { kind: "disk", title: page.diskTitle, intro: page.diskIntro, story: page.diskStory, hints: page.diskHints, commands: page.diskCommands, commandsTitle: page.diskCommandsTitle, onDone: onDisk })] }), _jsxs("div", { hidden: focus !== "cpu", children: [_jsx("p", { className: "kicker", children: page.kicker }), _jsx("h1", { children: page.title }), _jsx(Method, {}), _jsx(HostTerminal, { kind: "cpu", title: page.cpuTitle, intro: page.cpuIntro, story: page.cpuStory, hints: page.cpuHints, commands: page.cpuCommands, commandsTitle: page.cpuCommandsTitle, onDone: onCpu })] })] }));
}
function Method() {
    const { text } = useI18n();
    return (_jsxs("section", { className: "card", children: [_jsx("h2", { children: text.host.methodTitle }), _jsx("div", { className: "story", children: text.host.method.map((paragraph) => (_jsx("p", { className: "lede", children: paragraph }, paragraph))) }), _jsx("div", { className: "callout", children: text.host.callout })] }));
}
function HostTerminal({ kind, title, intro, story, hints, commands, commandsTitle, onDone, }) {
    const [host, setHost] = useState(() => createHost(kind));
    const [lines, setLines] = useState([]);
    const [value, setValue] = useState("");
    const [shownHints, setShownHints] = useState(0);
    const logRef = useRef(null);
    const reportedGoals = useRef(new Set());
    const linesRef = useRef(lines);
    linesRef.current = lines;
    const { lang, text } = useI18n();
    const goals = goalsFor(host, lang);
    const done = goals.every((goal) => goal.done);
    const finished = goals.filter((goal) => goal.done).map((goal) => goal.id).join(",");
    const prompt = kind === "disk" ? "root@api-disk:~#" : "root@api-cpu:~#";
    useEffect(() => {
        onDone(done);
    }, [done, onDone]);
    useEffect(() => {
        for (const id of finished.split(",").filter(Boolean)) {
            if (reportedGoals.current.has(id))
                continue;
            reportedGoals.current.add(id);
            track({ kind: "goal", lang, incident: kind, detail: id });
        }
    }, [finished, kind, lang]);
    useEffect(() => {
        logRef.current?.scrollTo(0, logRef.current.scrollHeight);
    }, [lines]);
    useEffect(() => {
        const commands = linesRef.current.map((line) => line.command);
        if (commands.length === 0)
            return;
        let current = createHost(kind);
        const next = commands.map((command) => {
            const result = runHost(current, command, lang);
            current = result.host;
            return { command, output: result.output };
        });
        setHost(current);
        setLines(next);
    }, [kind, lang]);
    function submit(event) {
        event.preventDefault();
        const command = value.trim();
        if (!command)
            return;
        const result = runHost(host, command, lang);
        setHost(result.host);
        setLines((prev) => [...prev, { command, output: result.output }]);
        setValue("");
        track({ kind: "command", lang, incident: kind, detail: command });
    }
    return (_jsxs("section", { className: "card", id: kind, children: [_jsx("h2", { children: title }), _jsx("p", { className: "lede", children: intro }), _jsx("div", { className: "story", children: story.map((paragraph) => (_jsx("p", { className: "lede", children: paragraph }, paragraph))) }), _jsx(CopyPrompt, { text: text.prompts[kind] }), _jsx("p", { className: "lede", children: text.goalsHost }), _jsx("ol", { className: "goals", children: goals.map((goal, index) => (_jsxs("li", { className: goal.done ? "done" : undefined, children: [_jsxs("strong", { children: [index + 1, ". ", goal.done ? text.done : "", goal.title] }), goal.note ? _jsx("p", { className: "note", children: goal.note }) : null] }, goal.id))) }), _jsx(CommandList, { title: commandsTitle, commands: commands }), _jsxs("div", { className: "term", children: [_jsx("div", { className: "log scroll", ref: logRef, children: lines.map((line, index) => (_jsxs("div", { children: [_jsxs("div", { children: [_jsx("span", { className: "prompt", children: prompt }), " ", line.command] }), line.output ? _jsx("div", { children: line.output }) : null] }, `${line.command}-${index}`))) }), _jsxs("form", { onSubmit: submit, children: [_jsx("span", { className: "prompt", children: prompt }), _jsx("input", { "aria-label": kind === "disk" ? text.host.diskCommand : text.host.cpuCommand, value: value, spellCheck: false, autoCapitalize: "off", onChange: (event) => setValue(event.target.value) }), _jsx("button", { type: "submit", children: text.run })] })] }), _jsxs("div", { className: "row", style: { marginTop: 12 }, children: [_jsx("button", { type: "button", className: "ghost", onClick: () => setShownHints((count) => Math.min(hints.length, count + 1)), disabled: shownHints >= hints.length, children: text.hint(Math.min(shownHints + 1, hints.length), hints.length) }), _jsx("button", { type: "button", className: "ghost", onClick: () => {
                            reportedGoals.current.clear();
                            setHost(createHost(kind));
                            setLines([]);
                            setValue("");
                            track({ kind: "reset", lang, incident: kind });
                        }, children: text.resetMachine })] }), shownHints > 0 ? (_jsx("ol", { className: "brief", children: hints.slice(0, shownHints).map((hint) => (_jsx("li", { children: hint }, hint))) })) : null] }));
}
