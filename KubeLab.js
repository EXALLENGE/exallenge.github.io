import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useRef, useState } from "react";
import { CommandList } from "./CommandList.js";
import { CopyPrompt } from "./CopyPrompt.js";
import { useI18n } from "./i18n.js";
import { track } from "./track.js";
import { createCluster, goalsFor, runKube } from "./kube.js";
export function KubeLab({ focus, onCrash, onEndpoints, onRollout, }) {
    const { text } = useI18n();
    const page = text.kube;
    return (_jsxs(_Fragment, { children: [_jsxs("div", { hidden: focus !== "crash", children: [_jsx("p", { className: "kicker", children: page.kicker }), _jsx("h1", { children: text.problems.crash.title }), _jsx(ClusterCard, {}), _jsx(KubeTerminal, { kind: "crash", title: page.crashTitle, intro: page.crashIntro, story: page.crashStory, hints: page.crashHints, commands: page.crashCommands, commandsTitle: page.crashCommandsTitle, onDone: onCrash })] }), _jsxs("div", { hidden: focus !== "endpoints", children: [_jsx("p", { className: "kicker", children: page.kicker }), _jsx("h1", { children: text.problems.endpoints.title }), _jsx(ClusterCard, {}), _jsx(KubeTerminal, { kind: "endpoints", title: page.endpointsTitle, intro: page.endpointsIntro, story: page.endpointsStory, hints: page.endpointsHints, commands: page.endpointsCommands, commandsTitle: page.endpointsCommandsTitle, onDone: onEndpoints })] }), _jsxs("div", { hidden: focus !== "rollout", children: [_jsx("p", { className: "kicker", children: page.kicker }), _jsx("h1", { children: text.problems.rollout.title }), _jsx(ClusterCard, {}), _jsx(KubeTerminal, { kind: "rollout", title: page.rolloutTitle, intro: page.rolloutIntro, story: page.rolloutStory, hints: page.rolloutHints, commands: page.rolloutCommands, commandsTitle: page.rolloutCommandsTitle, onDone: onRollout })] })] }));
}
function ClusterCard() {
    const { text } = useI18n();
    return (_jsxs("section", { className: "card", children: [_jsx("h2", { children: text.kube.clusterTitle }), _jsx("div", { className: "story", children: text.kube.cluster.map((paragraph) => (_jsx("p", { className: "lede", children: paragraph }, paragraph))) })] }));
}
function KubeTerminal({ kind, title, intro, story, hints, commands, commandsTitle, onDone, }) {
    const [cluster, setCluster] = useState(() => createCluster(kind));
    const [lines, setLines] = useState([]);
    const [value, setValue] = useState("");
    const [shownHints, setShownHints] = useState(0);
    const logRef = useRef(null);
    const reportedGoals = useRef(new Set());
    const linesRef = useRef(lines);
    linesRef.current = lines;
    const { lang, text } = useI18n();
    const goals = goalsFor(cluster, lang);
    const done = goals.every((goal) => goal.done);
    const finished = goals.filter((goal) => goal.done).map((goal) => goal.id).join(",");
    const prompt = "learner@laptop:~#";
    const label = kind === "crash"
        ? text.kube.crashCommand
        : kind === "endpoints"
            ? text.kube.endpointsCommand
            : text.kube.rolloutCommand;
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
        let current = createCluster(kind);
        const next = commands.map((command) => {
            const result = runKube(current, command, lang);
            current = result.cluster;
            return { command, output: result.output };
        });
        setCluster(current);
        setLines(next);
    }, [kind, lang]);
    function submit(event) {
        event.preventDefault();
        const command = value.trim();
        if (!command)
            return;
        const result = runKube(cluster, command, lang);
        setCluster(result.cluster);
        setLines((prev) => [...prev, { command, output: result.output }]);
        setValue("");
        track({ kind: "command", lang, incident: kind, detail: command });
    }
    return (_jsxs("section", { className: "card", id: kind, children: [_jsx("h2", { children: title }), _jsx("p", { className: "lede", children: intro }), _jsx("div", { className: "story", children: story.map((paragraph) => (_jsx("p", { className: "lede", children: paragraph }, paragraph))) }), _jsx(CopyPrompt, { text: text.prompts[kind] }), _jsx("p", { className: "lede", children: text.goalsKube }), _jsx("ol", { className: "goals", children: goals.map((goal, index) => (_jsxs("li", { className: goal.done ? "done" : undefined, children: [_jsxs("strong", { children: [index + 1, ". ", goal.done ? text.done : "", goal.title] }), goal.note ? _jsx("p", { className: "note", children: goal.note }) : null] }, goal.id))) }), _jsx(CommandList, { title: commandsTitle, commands: commands }), _jsxs("div", { className: "term", children: [_jsx("div", { className: "log scroll", ref: logRef, children: lines.map((line, index) => (_jsxs("div", { children: [_jsxs("div", { children: [_jsx("span", { className: "prompt", children: prompt }), " ", line.command] }), line.output ? _jsx("div", { children: line.output }) : null] }, `${line.command}-${index}`))) }), _jsxs("form", { onSubmit: submit, children: [_jsx("span", { className: "prompt", children: prompt }), _jsx("input", { "aria-label": label, value: value, spellCheck: false, autoCapitalize: "off", onChange: (event) => setValue(event.target.value) }), _jsx("button", { type: "submit", children: text.run })] })] }), _jsxs("div", { className: "row", style: { marginTop: 12 }, children: [_jsx("button", { type: "button", className: "ghost", onClick: () => setShownHints((count) => Math.min(hints.length, count + 1)), disabled: shownHints >= hints.length, children: text.hint(Math.min(shownHints + 1, hints.length), hints.length) }), _jsx("button", { type: "button", className: "ghost", onClick: () => {
                            reportedGoals.current.clear();
                            setCluster(createCluster(kind));
                            setLines([]);
                            setValue("");
                            track({ kind: "reset", lang, incident: kind });
                        }, children: text.resetCluster })] }), shownHints > 0 ? (_jsx("ol", { className: "brief", children: hints.slice(0, shownHints).map((hint) => (_jsx("li", { children: hint }, hint))) })) : null] }));
}
