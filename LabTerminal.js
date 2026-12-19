import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useRef, useState } from "react";
import { CommandList } from "./CommandList.js";
import { useI18n } from "./i18n.js";
import { createMachine, goalsFor, runCommand } from "./sim.js";
import { track } from "./track.js";
export function LabTerminal({ incident, title, intro, story, hints, commands, commandsTitle, onDone, }) {
    const [machine, setMachine] = useState(() => createMachine(incident));
    const [lines, setLines] = useState([]);
    const [value, setValue] = useState("");
    const [shownHints, setShownHints] = useState(0);
    const logRef = useRef(null);
    const reportedGoals = useRef(new Set());
    const { lang, text } = useI18n();
    const goals = goalsFor(machine, lang);
    const done = goals.every((goal) => goal.done);
    const finished = goals.filter((goal) => goal.done).map((goal) => goal.id).join(",");
    const prompt = incident === "laptop" ? "root@laptop:~#" : incident === "dns" ? "root@move:~#" : "root@lb:~#";
    useEffect(() => {
        onDone(done);
    }, [done, onDone]);
    useEffect(() => {
        for (const id of finished.split(",").filter(Boolean)) {
            if (reportedGoals.current.has(id))
                continue;
            reportedGoals.current.add(id);
            track({ kind: "goal", lang, incident, detail: id });
        }
    }, [finished, incident, lang]);
    useEffect(() => {
        logRef.current?.scrollTo(0, logRef.current.scrollHeight);
    }, [lines]);
    function submit(event) {
        event.preventDefault();
        const command = value.trim();
        if (!command)
            return;
        const result = runCommand(machine, command);
        setMachine(result.machine);
        setLines((prev) => [...prev, { command, output: result.output }]);
        setValue("");
        track({ kind: "command", lang, incident, detail: command });
    }
    return (_jsxs("section", { className: "card", id: incident, children: [_jsx("h2", { children: title }), _jsx("p", { className: "lede", children: intro }), _jsx("div", { className: "story", children: story.map((paragraph) => (_jsx("p", { className: "lede", children: paragraph }, paragraph))) }), _jsx("p", { className: "lede", children: text.goalsFiles }), _jsx("ol", { className: "goals", children: goals.map((goal, index) => (_jsxs("li", { className: goal.done ? "done" : undefined, children: [_jsxs("strong", { children: [index + 1, ". ", goal.done ? text.done : "", goal.title] }), goal.note ? _jsx("p", { className: "note", children: goal.note }) : null] }, goal.id))) }), commands && commandsTitle ? _jsx(CommandList, { title: commandsTitle, commands: commands }) : null, _jsxs("div", { className: "term", children: [_jsx("div", { className: "log", ref: logRef, children: lines.map((line, index) => (_jsxs("div", { children: [_jsxs("div", { children: [_jsx("span", { className: "prompt", children: prompt }), " ", line.command] }), line.output ? _jsx("div", { children: line.output }) : null] }, `${line.command}-${index}`))) }), _jsxs("form", { onSubmit: submit, children: [_jsx("span", { className: "prompt", children: prompt }), _jsx("input", { "aria-label": text.command, value: value, spellCheck: false, autoCapitalize: "off", onChange: (event) => setValue(event.target.value) }), _jsx("button", { type: "submit", children: text.run })] })] }), _jsxs("div", { className: "row", style: { marginTop: 12 }, children: [_jsx("button", { type: "button", className: "ghost", onClick: () => setShownHints((count) => Math.min(hints.length, count + 1)), disabled: shownHints >= hints.length, children: text.hint(Math.min(shownHints + 1, hints.length), hints.length) }), _jsx("button", { type: "button", className: "ghost", onClick: () => {
                            reportedGoals.current.clear();
                            setMachine(createMachine(incident));
                            setLines([]);
                            setValue("");
                            track({ kind: "reset", lang, incident });
                        }, children: text.resetMachine })] }), shownHints > 0 ? (_jsx("ol", { className: "brief", children: hints.slice(0, shownHints).map((hint) => (_jsx("li", { children: hint }, hint))) })) : null] }));
}
