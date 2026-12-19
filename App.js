import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useCallback, useEffect, useState } from "react";
import { Link, Navigate, useLocation } from "react-router";
import { CopyPrompt } from "./CopyPrompt.js";
import { HostLab } from "./HostLab.js";
import { InstallLab } from "./InstallLab.js";
import { NetLab } from "./NetLab.js";
import { StoreLab } from "./StoreLab.js";
import { LangSwitch, useI18n } from "./i18n.js";
import { KubeLab } from "./KubeLab.js";
import { LabTerminal } from "./LabTerminal.js";
import { LatencyLab } from "./LatencyLab.js";
import { track } from "./track.js";
const problems = [
    { id: "power", group: "rack" },
    { id: "media", group: "rack" },
    { id: "address", group: "rack" },
    { id: "ssh", group: "rack" },
    { id: "nic", group: "rack" },
    { id: "plan", group: "rack" },
    { id: "boot", group: "rack" },
    { id: "cassandra", group: "stores" },
    { id: "greenplum", group: "stores" },
    { id: "hadoop", group: "stores" },
    { id: "hbase", group: "stores" },
    { id: "laptop", group: "networks" },
    { id: "dns", group: "networks" },
    { id: "lb", group: "networks" },
    { id: "slow", group: "oncall" },
    { id: "disk", group: "machine" },
    { id: "full", group: "machine" },
    { id: "cpu", group: "machine" },
    { id: "oom", group: "machine" },
    { id: "crash", group: "kubernetes" },
    { id: "pending", group: "kubernetes" },
    { id: "endpoints", group: "kubernetes" },
    { id: "port", group: "kubernetes" },
    { id: "ready", group: "kubernetes" },
    { id: "rollout", group: "kubernetes" },
    { id: "pay", group: "kubernetes" },
    { id: "split", group: "kubernetes" },
    { id: "volume", group: "kubernetes" },
    { id: "lookup", group: "kubernetes" },
    { id: "node", group: "kubernetes" },
];
function isProblem(id) {
    return problems.some((item) => item.id === id);
}
export function App() {
    const { lang, text } = useI18n();
    const { pathname } = useLocation();
    const id = pathname.replace(/^\/+|\/+$/g, "");
    const problem = isProblem(id) ? id : null;
    const unknown = id !== "" && problem === null;
    const [done, setDone] = useState({
        power: false,
        media: false,
        address: false,
        ssh: false,
        nic: false,
        plan: false,
        boot: false,
        cassandra: false,
        greenplum: false,
        hadoop: false,
        hbase: false,
        laptop: false,
        dns: false,
        lb: false,
        slow: false,
        disk: false,
        full: false,
        cpu: false,
        oom: false,
        crash: false,
        pending: false,
        endpoints: false,
        port: false,
        ready: false,
        rollout: false,
        pay: false,
        split: false,
        volume: false,
        lookup: false,
        node: false,
    });
    const mark = useCallback((id, value) => {
        setDone((prev) => (prev[id] === value ? prev : { ...prev, [id]: value }));
    }, []);
    const onPower = useCallback((value) => mark("power", value), [mark]);
    const onMedia = useCallback((value) => mark("media", value), [mark]);
    const onAddress = useCallback((value) => mark("address", value), [mark]);
    const onSsh = useCallback((value) => mark("ssh", value), [mark]);
    const onNic = useCallback((value) => mark("nic", value), [mark]);
    const onPlan = useCallback((value) => mark("plan", value), [mark]);
    const onBoot = useCallback((value) => mark("boot", value), [mark]);
    const onCassandra = useCallback((value) => mark("cassandra", value), [mark]);
    const onGreenplum = useCallback((value) => mark("greenplum", value), [mark]);
    const onHadoop = useCallback((value) => mark("hadoop", value), [mark]);
    const onHbase = useCallback((value) => mark("hbase", value), [mark]);
    const onLaptop = useCallback((value) => mark("laptop", value), [mark]);
    const onDns = useCallback((value) => mark("dns", value), [mark]);
    const onLb = useCallback((value) => mark("lb", value), [mark]);
    const onSlow = useCallback((value) => mark("slow", value), [mark]);
    const onDisk = useCallback((value) => mark("disk", value), [mark]);
    const onFull = useCallback((value) => mark("full", value), [mark]);
    const onCpu = useCallback((value) => mark("cpu", value), [mark]);
    const onOom = useCallback((value) => mark("oom", value), [mark]);
    const onCrash = useCallback((value) => mark("crash", value), [mark]);
    const onPending = useCallback((value) => mark("pending", value), [mark]);
    const onEndpoints = useCallback((value) => mark("endpoints", value), [mark]);
    const onPort = useCallback((value) => mark("port", value), [mark]);
    const onReady = useCallback((value) => mark("ready", value), [mark]);
    const onRollout = useCallback((value) => mark("rollout", value), [mark]);
    const onPay = useCallback((value) => mark("pay", value), [mark]);
    const onSplit = useCallback((value) => mark("split", value), [mark]);
    const onVolume = useCallback((value) => mark("volume", value), [mark]);
    const onLookup = useCallback((value) => mark("lookup", value), [mark]);
    const onNode = useCallback((value) => mark("node", value), [mark]);
    useEffect(() => {
        document.title = problem ? text.problems[problem].title : text.tocTitle;
        window.scrollTo(0, 0);
    }, [pathname, problem, text]);
    useEffect(() => {
        if (unknown)
            return;
        track({ kind: "open", path: pathname, lang, incident: problem });
    }, [pathname, problem, unknown, lang]);
    return (_jsxs("main", { className: "page", children: [_jsx(LangSwitch, {}), unknown ? _jsx(Navigate, { to: "/", replace: true }) : null, problem === null && !unknown ? _jsx(Contents, { done: done }) : null, _jsxs("div", { hidden: problem !== "power" && problem !== "media" && problem !== "address" && problem !== "ssh", children: [_jsx(Back, {}), _jsx(InstallLab, { focus: problem === "media" || problem === "address" || problem === "ssh" ? problem : "power", onPower: onPower, onMedia: onMedia, onAddress: onAddress, onSsh: onSsh })] }), _jsxs("div", { hidden: problem !== "nic" && problem !== "plan" && problem !== "boot", children: [_jsx(Back, {}), _jsx(NetLab, { focus: problem === "plan" || problem === "boot" ? problem : "nic", onNic: onNic, onPlan: onPlan, onBoot: onBoot })] }), _jsxs("div", { hidden: problem !== "cassandra" && problem !== "greenplum" && problem !== "hadoop" && problem !== "hbase", children: [_jsx(Back, {}), _jsx(StoreLab, { focus: problem === "greenplum" || problem === "hadoop" || problem === "hbase" ? problem : "cassandra", onCassandra: onCassandra, onGreenplum: onGreenplum, onHadoop: onHadoop, onHbase: onHbase })] }), _jsxs("div", { hidden: problem !== "laptop", children: [_jsx(Back, {}), _jsx("p", { className: "kicker", children: text.laptop.kicker }), _jsx("h1", { children: text.problems.laptop.title }), _jsx(ShopStory, { title: text.laptop.storyTitle, paragraphs: text.laptop.paragraphs, callout: text.laptop.callout, prompt: text.prompts.laptop }), _jsx(Signals, {}), _jsx(LabTerminal, { incident: "laptop", title: text.laptop.incidentTitle, intro: text.laptop.intro, story: text.laptop.story, hints: text.laptop.hints, commands: text.laptop.commands, commandsTitle: text.laptop.commandsTitle, onDone: onLaptop })] }), _jsxs("div", { hidden: problem !== "dns", children: [_jsx(Back, {}), _jsx("p", { className: "kicker", children: text.dns.kicker }), _jsx("h1", { children: text.problems.dns.title }), _jsx(ShopStory, { title: text.dns.storyTitle, paragraphs: text.dns.paragraphs, callout: text.dns.callout, prompt: text.prompts.dns }), _jsx(Signals, {}), _jsx(LabTerminal, { incident: "dns", title: text.dns.incidentTitle, intro: text.dns.intro, story: text.dns.story, hints: text.dns.hints, commands: text.dns.commands, commandsTitle: text.dns.commandsTitle, onDone: onDns })] }), _jsxs("div", { hidden: problem !== "lb", children: [_jsx(Back, {}), _jsx("p", { className: "kicker", children: text.lb.kicker }), _jsx("h1", { children: text.problems.lb.title }), _jsx(ShopStory, { title: text.lb.storyTitle, paragraphs: text.lb.paragraphs, prompt: text.prompts.lb }), _jsx(Signals, {}), _jsx(LabTerminal, { incident: "lb", title: text.lb.incidentTitle, intro: text.lb.intro, story: text.lb.story, hints: text.lb.hints, commands: text.lb.commands, commandsTitle: text.lb.commandsTitle, onDone: onLb })] }), _jsxs("div", { hidden: problem !== "slow", children: [_jsx(Back, {}), _jsx(LatencyLab, { onDone: onSlow })] }), _jsxs("div", { hidden: problem !== "disk" && problem !== "cpu" && problem !== "full" && problem !== "oom", children: [_jsx(Back, {}), _jsx(HostLab, { focus: problem === "cpu" || problem === "full" || problem === "oom" ? problem : "disk", onDisk: onDisk, onCpu: onCpu, onFull: onFull, onOom: onOom })] }), _jsxs("div", { hidden: problem !== "crash" && problem !== "endpoints" && problem !== "rollout" && problem !== "port" && problem !== "pending" && problem !== "ready" && problem !== "pay" && problem !== "split" && problem !== "volume" && problem !== "lookup" && problem !== "node", children: [_jsx(Back, {}), _jsx(KubeLab, { focus: problem === "endpoints" || problem === "rollout" || problem === "port" || problem === "pending" || problem === "ready" || problem === "pay" || problem === "split" || problem === "volume" || problem === "lookup" || problem === "node" ? problem : "crash", onCrash: onCrash, onEndpoints: onEndpoints, onRollout: onRollout, onPort: onPort, onPending: onPending, onReady: onReady, onPay: onPay, onSplit: onSplit, onVolume: onVolume, onLookup: onLookup, onNode: onNode })] })] }));
}
function Contents({ done }) {
    const { text } = useI18n();
    let group = "";
    return (_jsxs(_Fragment, { children: [_jsx("p", { className: "kicker", children: text.tocKicker }), _jsx("h1", { children: text.tocTitle }), _jsx("p", { className: "lede", children: text.tocLede }), _jsx("div", { className: "toc", children: problems.map((item) => {
                    const heading = item.group === group ? null : text.groups[item.group];
                    group = item.group;
                    const card = text.problems[item.id];
                    return (_jsxs("div", { children: [heading ? _jsx("h2", { className: "toc-group", children: heading }) : null, _jsxs(Link, { to: `/${item.id}`, className: done[item.id] ? "done" : undefined, children: [_jsxs("strong", { children: [done[item.id] ? "✓ " : "", card.title] }), _jsx("span", { children: card.text })] })] }, item.id));
                }) })] }));
}
function Back() {
    const { text } = useI18n();
    return (_jsx(Link, { to: "/", className: "ghost back", children: text.back }));
}
function ShopStory({ title, paragraphs, callout, prompt, }) {
    return (_jsxs("section", { className: "card", children: [_jsx("h2", { children: title }), _jsx("div", { className: "story", children: paragraphs.map((paragraph) => (_jsx("p", { className: "lede", children: paragraph }, paragraph))) }), callout ? _jsx("div", { className: "callout", children: callout }) : null, _jsx(CopyPrompt, { text: prompt })] }));
}
function Signals() {
    const { text } = useI18n();
    return (_jsxs("section", { className: "card", children: [_jsx("h2", { children: text.signalsTitle }), _jsx("p", { className: "lede", children: text.signalsLede }), _jsx("ul", { className: "signals", children: text.signals.map(([message, layer, meaning]) => (_jsxs("li", { children: [_jsx("code", { children: message }), _jsx("span", { className: "layer", children: layer }), _jsx("span", { children: meaning })] }, message))) })] }));
}
