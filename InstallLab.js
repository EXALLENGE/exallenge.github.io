import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import { CopyPrompt } from "./CopyPrompt.js";
import { attachMedia, bootDisk, bootUsb, createInstall, draft, goalFor, install, powerOn, runSsh, } from "./install.js";
import { useI18n } from "./i18n.js";
import { track } from "./track.js";
const steps = ["power", "media", "address", "ssh"];
export function InstallLab({ focus, onPower, onMedia, onAddress, onSsh, }) {
    const { lang, text } = useI18n();
    const page = text.install;
    const [server, setServer] = useState(createInstall);
    const [lines, setLines] = useState([]);
    const [value, setValue] = useState("");
    const [installing, setInstalling] = useState(false);
    const [hints, setHints] = useState({ power: 0, media: 0, address: 0, ssh: 0 });
    const logRef = useRef(null);
    const reported = useRef(new Set());
    const installTimer = useRef(null);
    const story = page.steps[focus];
    const goal = goalFor(focus, server, lang);
    const done = {
        power: goalFor("power", server, lang).done,
        media: goalFor("media", server, lang).done,
        address: goalFor("address", server, lang).done,
        ssh: goalFor("ssh", server, lang).done,
    };
    useEffect(() => onPower(done.power), [done.power, onPower]);
    useEffect(() => onMedia(done.media), [done.media, onMedia]);
    useEffect(() => onAddress(done.address), [done.address, onAddress]);
    useEffect(() => onSsh(done.ssh), [done.ssh, onSsh]);
    useEffect(() => {
        if (!goal.done || reported.current.has(focus))
            return;
        reported.current.add(focus);
        track({ kind: "goal", lang, incident: focus, detail: focus });
    }, [focus, goal.done, lang]);
    useEffect(() => {
        logRef.current?.scrollTo(0, logRef.current.scrollHeight);
    }, [lines, focus]);
    useEffect(() => () => {
        if (installTimer.current !== null)
            window.clearTimeout(installTimer.current);
    }, []);
    function act(detail, next) {
        setServer(next);
        track({ kind: "choice", lang, incident: focus, detail });
    }
    function reset() {
        if (installTimer.current !== null)
            window.clearTimeout(installTimer.current);
        reported.current.clear();
        setInstalling(false);
        setServer(createInstall());
        setLines([]);
        setValue("");
        setHints({ power: 0, media: 0, address: 0, ssh: 0 });
        track({ kind: "reset", lang, incident: focus });
    }
    function submitInstall(event) {
        event.preventDefault();
        if (installing)
            return;
        const address = server.address.trim();
        const gateway = server.gateway.trim();
        if (!address || !gateway) {
            act("install", install(server));
            return;
        }
        setInstalling(true);
        installTimer.current = window.setTimeout(() => {
            setInstalling(false);
            act("install", install(server));
        }, 700);
    }
    function submitSsh(event) {
        event.preventDefault();
        const command = value.trim();
        if (!command)
            return;
        const result = runSsh(server, command);
        setServer(result.server);
        setLines((prev) => [...prev, { command, output: result.output }]);
        setValue("");
        track({ kind: "command", lang, incident: "ssh", detail: command });
    }
    const shown = hints[focus];
    const hintList = story.hints;
    return (_jsxs(_Fragment, { children: [_jsx("p", { className: "kicker", children: page.kicker }), _jsx("h1", { children: text.problems[focus].title }), _jsx("nav", { className: "row", "aria-label": page.stepsLabel, children: steps.map((step, index) => (_jsxs(Link, { to: `/${step}`, className: step === focus ? "primary" : "ghost", children: [done[step] ? "✓ " : "", index + 1, ". ", page.stepNames[step]] }, step))) }), _jsxs("section", { className: "card", children: [_jsx("h2", { children: story.storyTitle }), _jsx("div", { className: "story", children: story.paragraphs.map((paragraph) => (_jsx("p", { className: "lede", children: paragraph }, paragraph))) }), _jsx(CopyPrompt, { text: text.prompts[focus] })] }), _jsxs("section", { className: "card", children: [_jsx("h2", { children: story.incidentTitle }), _jsx("p", { className: "lede", children: story.intro }), _jsx("ol", { className: "goals", children: _jsxs("li", { className: goal.done ? "done" : undefined, children: [_jsxs("strong", { children: ["1. ", goal.done ? text.done : "", goal.title] }), goal.note ? _jsx("p", { className: "note", children: goal.note }) : null] }) }), _jsxs("div", { className: focus === "ssh" ? "ssh-layout" : undefined, children: [_jsxs("div", { className: "idrac", children: [_jsxs("div", { className: "idrac-bar", children: [_jsx("span", { children: page.consoleTitle }), _jsx("code", { children: page.consoleUrl })] }), _jsx(Screen, { server: server, focus: focus, children: focus === "address" && server.sawInstaller ? (_jsxs("form", { className: "install-form", onSubmit: submitInstall, children: [_jsx("p", { className: "lede", children: page.socket }), _jsxs("label", { className: "field", children: [page.addressLabel, _jsx("input", { "aria-label": page.addressLabel, value: server.address, spellCheck: false, disabled: installing, onChange: (event) => setServer(draft(server, "address", event.target.value)) })] }), _jsxs("label", { className: "field", children: [page.gatewayLabel, _jsx("input", { "aria-label": page.gatewayLabel, value: server.gateway, spellCheck: false, disabled: installing, onChange: (event) => setServer(draft(server, "gateway", event.target.value)) })] }), installing ? _jsx("div", { className: "bar", "aria-hidden": "true", children: _jsx("span", {}) }) : null, _jsx("button", { type: "submit", className: "primary", disabled: installing || (server.screen !== "installer" && server.screen !== "done"), children: installing ? page.installing : page.installButton }), server.screen !== "installer" && server.screen !== "done" ? (_jsx("button", { type: "button", className: "ghost", onClick: () => act("usb", bootUsb(server)), children: page.reopen })) : null] })) : null }), focus === "power" ? (_jsx("div", { className: "idrac-actions", children: _jsx("button", { type: "button", className: "primary", disabled: server.power, onClick: () => act("power", powerOn(server)), children: server.power ? page.powerOn : page.powerButton }) })) : null, focus === "media" ? (_jsxs("div", { className: "idrac-actions", children: [_jsx("button", { type: "button", className: "primary", disabled: server.media, onClick: () => act("media", attachMedia(server)), children: server.media ? page.attached : page.attach }), server.power && server.media ? (_jsxs("div", { className: "boot-choices", children: [_jsx("button", { type: "button", className: server.screen === "disk" || server.screen === "os" ? "primary" : "ghost", onClick: () => act("disk", bootDisk(server)), children: page.bootDisk }), _jsx("button", { type: "button", className: server.screen === "installer" || server.screen === "done" ? "primary" : "ghost", onClick: () => act("usb", bootUsb(server)), children: page.bootUsb })] })) : null] })) : null] }), focus === "ssh" ? (_jsxs("div", { className: "term", children: [_jsx("div", { className: "log", ref: logRef, children: lines.map((line, index) => (_jsxs("div", { children: [_jsxs("div", { children: [_jsx("span", { className: "prompt", children: page.sshPrompt }), " ", line.command] }), _jsx("div", { children: line.output })] }, `${line.command}-${index}`))) }), _jsxs("form", { onSubmit: submitSsh, children: [_jsx("span", { className: "prompt", children: page.sshPrompt }), _jsx("input", { "aria-label": text.command, value: value, spellCheck: false, autoCapitalize: "off", onChange: (event) => setValue(event.target.value) }), _jsx("button", { type: "submit", children: text.run })] })] })) : null] }), focus === "media" && !server.power ? _jsx("p", { className: "lede", children: _jsx(Link, { to: "/power", children: page.openPower }) }) : null, focus === "address" && !server.sawInstaller ? _jsx("p", { className: "lede", children: _jsx(Link, { to: server.power ? "/media" : "/power", children: server.power ? page.openMedia : page.openPower }) }) : null, _jsxs("div", { className: "row", style: { marginTop: 12 }, children: [_jsx("button", { type: "button", className: "ghost", disabled: shown >= hintList.length, onClick: () => setHints((prev) => ({ ...prev, [focus]: Math.min(hintList.length, prev[focus] + 1) })), children: text.hint(Math.min(shown + 1, hintList.length), hintList.length) }), _jsx("button", { type: "button", className: "ghost", onClick: reset, children: page.reset })] }), shown > 0 ? (_jsx("ol", { className: "brief", children: hintList.slice(0, shown).map((hint) => (_jsx("li", { children: hint }, hint))) })) : null] })] }));
}
function Screen({ server, focus, children }) {
    const { text } = useI18n();
    const page = text.install;
    const body = screenText(server, focus, page);
    return (_jsxs("div", { className: server.power ? `screen${focus === "ssh" ? " mini" : ""}` : "screen off", children: [body, children] }));
}
function screenText(server, focus, page) {
    if (!server.power)
        return page.noSignal;
    if (focus === "ssh" && server.installed)
        return `${page.booted}\n${page.addressLabel}: ${server.savedAddress}\n${page.gatewayLabel}: ${server.savedGateway}`;
    if (focus === "address" && server.sawInstaller && (server.screen === "installer" || server.screen === "done")) {
        return server.screen === "done" ? `${page.installerTitle}\n${page.installed(server.savedAddress, server.savedGateway)}` : page.installerTitle;
    }
    if (server.screen === "os")
        return `${page.booted}\n${page.addressLabel}: ${server.savedAddress}`;
    if (server.screen === "done")
        return page.installed(server.savedAddress, server.savedGateway);
    if (server.screen === "installer")
        return `${page.installerTitle}\n${page.socket}`;
    if (server.screen === "disk")
        return `${page.biosTitle}\n${page.diskEmpty}`;
    return `${page.biosTitle}\n${server.media ? page.biosUsb : page.biosEmpty}`;
}
