import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { CommandList } from "./CommandList.js";
import { CopyPrompt } from "./CopyPrompt.js";
import { createNet, goalFor, runNet } from "./net.js";
import { useI18n } from "./i18n.js";
import { track } from "./track.js";
const steps = ["nic", "plan", "boot"];
export function NetLab({ focus, onNic, onPlan, onBoot, }) {
    const { lang, text } = useI18n();
    const page = text.net;
    const [net, setNet] = useState(createNet);
    const [lines, setLines] = useState([]);
    const [value, setValue] = useState("");
    const [hints, setHints] = useState({ nic: 0, plan: 0, boot: 0 });
    const logRef = useRef(null);
    const reported = useRef(new Set());
    const story = page.steps[focus];
    const goal = goalFor(focus, net, lang);
    const done = {
        nic: goalFor("nic", net, lang).done,
        plan: goalFor("plan", net, lang).done,
        boot: goalFor("boot", net, lang).done,
    };
    useEffect(() => onNic(done.nic), [done.nic, onNic]);
    useEffect(() => onPlan(done.plan), [done.plan, onPlan]);
    useEffect(() => onBoot(done.boot), [done.boot, onBoot]);
    useEffect(() => {
        if (!goal.done || reported.current.has(focus))
            return;
        reported.current.add(focus);
        track({ kind: "goal", lang, incident: focus, detail: focus });
    }, [focus, goal.done, lang]);
    useEffect(() => {
        logRef.current?.scrollTo(0, logRef.current.scrollHeight);
    }, [lines, focus]);
    function submit(event) {
        event.preventDefault();
        const command = value.trim();
        if (!command)
            return;
        const result = runNet(net, command);
        setNet(result.net);
        setLines((prev) => [...prev, { command, output: result.output }]);
        setValue("");
        track({ kind: "command", lang, incident: focus, detail: command });
    }
    function reset() {
        reported.current.clear();
        setNet(createNet());
        setLines([]);
        setValue("");
        setHints({ nic: 0, plan: 0, boot: 0 });
        track({ kind: "reset", lang, incident: focus });
    }
    const shown = hints[focus];
    return (_jsxs(_Fragment, { children: [_jsx("p", { className: "kicker", children: page.kicker }), _jsx("h1", { children: text.problems[focus].title }), _jsx("nav", { className: "row", "aria-label": page.stepsLabel, children: steps.map((step, index) => (_jsxs(Link, { to: `/${step}`, className: step === focus ? "primary" : "ghost", children: [done[step] ? "✓ " : "", index + 1, ". ", page.stepNames[step]] }, step))) }), _jsxs("section", { className: "card", children: [_jsx("h2", { children: story.storyTitle }), _jsx("div", { className: "story", children: story.paragraphs.map((paragraph) => (_jsx("p", { className: "lede", children: paragraph }, paragraph))) }), _jsx(CopyPrompt, { text: text.prompts[focus] })] }), _jsxs("section", { className: "card", children: [_jsx("h2", { children: story.incidentTitle }), _jsx("p", { className: "lede", children: story.intro }), _jsx("ol", { className: "goals", children: _jsxs("li", { className: goal.done ? "done" : undefined, children: [_jsxs("strong", { children: ["1. ", goal.done ? text.done : "", goal.title] }), goal.note ? _jsx("p", { className: "note", children: goal.note }) : null] }) }), _jsx(CommandList, { title: page.commandsTitle, commands: page.commands }), _jsxs("div", { className: "term", children: [_jsx("div", { className: "log", ref: logRef, children: lines.map((line, index) => (_jsxs("div", { children: [_jsxs("div", { children: [_jsx("span", { className: "prompt", children: page.prompt }), " ", line.command] }), line.output ? _jsx("div", { children: line.output }) : null] }, `${line.command}-${index}`))) }), _jsxs("form", { onSubmit: submit, children: [_jsx("span", { className: "prompt", children: page.prompt }), _jsx("input", { "aria-label": text.command, value: value, spellCheck: false, autoCapitalize: "off", onChange: (event) => setValue(event.target.value) }), _jsx("button", { type: "submit", children: text.run })] })] }), _jsxs("div", { className: "row", style: { marginTop: 12 }, children: [_jsx("button", { type: "button", className: "ghost", disabled: shown >= story.hints.length, onClick: () => setHints((prev) => ({ ...prev, [focus]: Math.min(story.hints.length, prev[focus] + 1) })), children: text.hint(Math.min(shown + 1, story.hints.length), story.hints.length) }), _jsx("button", { type: "button", className: "ghost", onClick: reset, children: text.resetMachine })] }), shown > 0 ? (_jsx("ol", { className: "brief", children: story.hints.slice(0, shown).map((hint) => (_jsx("li", { children: hint }, hint))) })) : null] })] }));
}
