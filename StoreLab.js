import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useRef, useState } from "react";
import { CommandList } from "./CommandList.js";
import { CopyPrompt } from "./CopyPrompt.js";
import { createStore, goalsFor, runStore } from "./store.js";
import { useI18n } from "./i18n.js";
import { track } from "./track.js";
export function StoreLab({ focus, onCassandra, onGreenplum, onHadoop, onHbase, }) {
    const { lang, text } = useI18n();
    const page = text.stores;
    const [stores, setStores] = useState(() => ({
        cassandra: createStore("cassandra"),
        greenplum: createStore("greenplum"),
        hadoop: createStore("hadoop"),
        hbase: createStore("hbase"),
    }));
    const [lines, setLines] = useState({
        cassandra: [],
        greenplum: [],
        hadoop: [],
        hbase: [],
    });
    const [value, setValue] = useState("");
    const [hints, setHints] = useState({ cassandra: 0, greenplum: 0, hadoop: 0, hbase: 0 });
    const logRef = useRef(null);
    const reported = useRef(new Set());
    const story = page.steps[focus];
    const store = stores[focus];
    const goals = goalsFor(store, lang);
    useEffect(() => onCassandra(goalsFor(stores.cassandra, lang).every((goal) => goal.done)), [stores.cassandra, lang, onCassandra]);
    useEffect(() => onGreenplum(goalsFor(stores.greenplum, lang).every((goal) => goal.done)), [stores.greenplum, lang, onGreenplum]);
    useEffect(() => onHadoop(goalsFor(stores.hadoop, lang).every((goal) => goal.done)), [stores.hadoop, lang, onHadoop]);
    useEffect(() => onHbase(goalsFor(stores.hbase, lang).every((goal) => goal.done)), [stores.hbase, lang, onHbase]);
    useEffect(() => {
        for (const goal of goals) {
            if (!goal.done || reported.current.has(`${focus}:${goal.id}`))
                continue;
            reported.current.add(`${focus}:${goal.id}`);
            track({ kind: "goal", lang, incident: focus, detail: goal.id });
        }
    }, [focus, goals, lang]);
    useEffect(() => {
        logRef.current?.scrollTo(0, logRef.current.scrollHeight);
    }, [lines, focus]);
    function submit(event) {
        event.preventDefault();
        const command = value.trim();
        if (!command)
            return;
        const result = runStore(store, command);
        setStores((prev) => ({ ...prev, [focus]: result.store }));
        setLines((prev) => ({ ...prev, [focus]: [...prev[focus], { command, output: result.output }] }));
        setValue("");
        track({ kind: "command", lang, incident: focus, detail: command });
    }
    function reset() {
        for (const goal of goals)
            reported.current.delete(`${focus}:${goal.id}`);
        setStores((prev) => ({ ...prev, [focus]: createStore(focus) }));
        setLines((prev) => ({ ...prev, [focus]: [] }));
        setValue("");
        setHints((prev) => ({ ...prev, [focus]: 0 }));
        track({ kind: "reset", lang, incident: focus });
    }
    const shown = hints[focus];
    const log = lines[focus];
    return (_jsxs(_Fragment, { children: [_jsx("p", { className: "kicker", children: page.kicker }), _jsx("h1", { children: text.problems[focus].title }), _jsxs("section", { className: "card", children: [_jsx("h2", { children: story.storyTitle }), _jsx("div", { className: "story", children: story.paragraphs.map((paragraph) => (_jsx("p", { className: "lede", children: paragraph }, paragraph))) }), _jsx(CopyPrompt, { text: text.prompts[focus] })] }), _jsxs("section", { className: "card", children: [_jsx("h2", { children: story.incidentTitle }), _jsx("p", { className: "lede", children: story.intro }), _jsx("ol", { className: "goals", children: goals.map((goal, index) => (_jsxs("li", { className: goal.done ? "done" : undefined, children: [_jsxs("strong", { children: [index + 1, ". ", goal.done ? text.done : "", goal.title] }), goal.note ? _jsx("p", { className: "note", children: goal.note }) : null] }, goal.id))) }), _jsx(CommandList, { title: story.commandsTitle, commands: story.commands }), _jsxs("div", { className: "term", children: [_jsx("div", { className: "log", ref: logRef, children: log.map((line, index) => (_jsxs("div", { children: [_jsxs("div", { children: [_jsx("span", { className: "prompt", children: page.prompt }), " ", line.command] }), line.output ? _jsx("div", { children: line.output }) : null] }, `${line.command}-${index}`))) }), _jsxs("form", { onSubmit: submit, children: [_jsx("span", { className: "prompt", children: page.prompt }), _jsx("input", { "aria-label": text.command, value: value, spellCheck: false, autoCapitalize: "off", onChange: (event) => setValue(event.target.value) }), _jsx("button", { type: "submit", children: text.run })] })] }), _jsxs("div", { className: "row", style: { marginTop: 12 }, children: [_jsx("button", { type: "button", className: "ghost", disabled: shown >= story.hints.length, onClick: () => setHints((prev) => ({ ...prev, [focus]: Math.min(story.hints.length, prev[focus] + 1) })), children: text.hint(Math.min(shown + 1, story.hints.length), story.hints.length) }), _jsx("button", { type: "button", className: "ghost", onClick: reset, children: text.resetMachine })] }), shown > 0 ? (_jsx("ol", { className: "brief", children: story.hints.slice(0, shown).map((hint) => (_jsx("li", { children: hint }, hint))) })) : null] })] }));
}
