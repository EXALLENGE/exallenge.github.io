import { tr } from "./lang.js";
const FILE = "/etc/netplan/01-net.yaml";
const NIC = "/root/nic.txt";
const ADDRESS = "10.0.1.50/24";
const GATEWAY = "10.0.1.1";
const LIVE = "eno2";
const INITIAL = `network:
  version: 2
  ethernets:
    eno1:
      addresses:
        - 10.0.1.15/24
      routes:
        - to: default
          via: 10.0.1.9
`;
export function createNet() {
    const net = {
        files: { [FILE]: INITIAL },
        sawLink: false,
        liveIface: null,
        liveAddress: null,
        liveGateway: null,
        fromFile: false,
        rebooted: false,
        survived: false,
    };
    applyFile(net);
    return net;
}
export function runNet(net, line) {
    const next = clone(net);
    const trimmed = line.trim();
    if (!trimmed)
        return { net: next, output: "" };
    const tokens = explodeRedirects(splitArgs(trimmed));
    const redirAt = tokens.findIndex((token) => token === ">" || token === ">>");
    const redir = redirAt >= 0 ? { append: tokens[redirAt] === ">>", path: expandPath(tokens[redirAt + 1] ?? "") } : undefined;
    const args = redirAt >= 0 ? tokens.slice(0, redirAt) : tokens;
    const cmd = args[0] ?? "";
    if (redir && !redir.path)
        return { net, output: "bash: syntax error near unexpected token `newline'" };
    let output = "";
    const writeOut = (text) => {
        if (!redir) {
            output = text;
            return;
        }
        const prev = next.files[redir.path] ?? "";
        next.files[redir.path] = redir.append ? prev + text : text;
        if (redir.path === FILE) {
            next.survived = false;
            next.fromFile = false;
        }
    };
    switch (cmd) {
        case "echo":
            writeOut(`${args.slice(1).join(" ")}\n`);
            break;
        case "cat":
            output = cat(next, args.slice(1));
            break;
        case "ls":
            output = ls(next, args.slice(1));
            break;
        case "sed":
            output = sed(next, args.slice(1));
            break;
        case "ip":
            output = ip(next, args.slice(1));
            break;
        case "ping":
            output = ping(next, args.slice(1));
            break;
        case "netplan":
            output = netplan(next, args.slice(1));
            break;
        case "reboot":
            output = reboot(next);
            break;
        default:
            output = `bash: ${cmd}: command not found`;
    }
    return { net: next, output: output.replace(/\s+$/, "") };
}
export function goalFor(step, net, lang = "ru") {
    if (step === "nic") {
        const written = (net.files[NIC] ?? "").trim();
        const done = net.sawLink && written === LIVE;
        let note;
        if (!done && !net.sawLink)
            note = tr(lang, "Сначала ip link. Имя розетки берут с экрана.", "Run ip link first. The socket name comes from the screen.");
        else if (!done && written === "eno1")
            note = tr(lang, "У eno1 нет кабеля.", "eno1 has no cable.");
        else if (!done)
            note = tr(lang, "В ~/nic.txt нужно имя розетки, где state UP.", "~/nic.txt needs the socket whose state is UP.");
        return { id: "nic", title: tr(lang, "В ~/nic.txt имя розетки, где есть кабель.", "~/nic.txt has the socket that has the cable."), done, note };
    }
    if (step === "plan") {
        const file = readFile(net);
        const done = fileCorrect(file) && net.fromFile && pingOk(net);
        return {
            id: "plan",
            title: tr(lang, "Файл применён: 10.0.1.50 и шлюз 10.0.1.1 на розетке с кабелем, ping проходит.", "The file is applied: 10.0.1.50 and gateway 10.0.1.1 on the socket with the cable, and ping answers."),
            done,
            note: done ? undefined : planNote(net, file, lang),
        };
    }
    const done = net.survived && pingOk(net);
    let note;
    if (!done && pingOk(net)) {
        note = tr(lang, "Адрес есть сейчас. После reboot он останется только если лежит в файле.", "The address is here now. After reboot it stays only if it is in the file.");
    }
    else if (!done && net.rebooted) {
        note = tr(lang, "После reboot адреса нет. Команда ip его не сохраняет, его читают из файла.", "After reboot the address is gone. The ip command does not save it; it is read from the file.");
    }
    return {
        id: "boot",
        title: tr(lang, "После reboot ping 10.0.1.1 проходит, адрес 10.0.1.50 на месте.", "After reboot, ping 10.0.1.1 answers and 10.0.1.50 is still there."),
        done,
        note,
    };
}
function planNote(net, file, lang) {
    if (!file)
        return tr(lang, "Файл netplan не читается.", "The netplan file cannot be read.");
    if (file.iface === "eno1")
        return tr(lang, "В файле адрес на eno1. У этой розетки нет кабеля.", "The file puts the address on eno1. That socket has no cable.");
    if (file.address !== ADDRESS)
        return tr(lang, "В файле не тот адрес. Касса ждёт 10.0.1.50.", "The address in the file is wrong. The checkout expects 10.0.1.50.");
    if (file.gateway !== GATEWAY)
        return tr(lang, "Шлюз в файле не 10.0.1.1.", "The gateway in the file is not 10.0.1.1.");
    if (!net.fromFile)
        return tr(lang, "Файл ещё не применён. netplan apply переносит его на карту. Команда ip пропадёт после reboot.", "The file is not applied yet. netplan apply copies it onto the card. The ip command disappears after reboot.");
    if (!pingOk(net))
        return tr(lang, "ping 10.0.1.1 молчит.", "ping 10.0.1.1 stays silent.");
    return undefined;
}
function clone(net) {
    return { ...net, files: { ...net.files } };
}
function readFile(net) {
    const text = net.files[FILE];
    if (text === undefined)
        return null;
    const iface = text.match(/ethernets:\n\s+([a-z0-9]+):/)?.[1] ?? "";
    const address = text.match(/\d+\.\d+\.\d+\.\d+\/\d+/)?.[0] ?? "";
    const gateway = text.match(/via:\s*(\d+\.\d+\.\d+\.\d+)/)?.[1] ?? "";
    if (!iface || !address)
        return null;
    return { iface, address, gateway };
}
function fileCorrect(file) {
    return file?.iface === LIVE && file.address === ADDRESS && file.gateway === GATEWAY;
}
function pingOk(net) {
    return net.liveIface === LIVE && net.liveAddress === ADDRESS;
}
function applyFile(net) {
    const file = readFile(net);
    if (!file) {
        net.liveIface = null;
        net.liveAddress = null;
        net.liveGateway = null;
        net.fromFile = false;
        return false;
    }
    net.liveIface = file.iface;
    net.liveAddress = file.address;
    net.liveGateway = file.gateway;
    net.fromFile = true;
    return true;
}
function carrier(iface) {
    return iface === LIVE;
}
function ip(net, args) {
    const brief = args.includes("-br");
    const sub = args.find((arg) => arg === "link" || arg === "addr" || arg === "address");
    if (sub === "link") {
        net.sawLink = true;
        if (brief) {
            return ["lo               UNKNOWN        00:00:00:00:00:00", "eno1             DOWN           3c:fd:fe:aa:01:10", "eno2             UP             3c:fd:fe:aa:01:11"].join("\n");
        }
        return [
            "1: lo: <LOOPBACK,UP> mtu 65536",
            "2: eno1: <NO-CARRIER,BROADCAST,MULTICAST,UP> mtu 1500 state DOWN",
            "    link/ether 3c:fd:fe:aa:01:10",
            "3: eno2: <BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 state UP",
            "    link/ether 3c:fd:fe:aa:01:11",
        ].join("\n");
    }
    if (sub === "addr" || sub === "address") {
        if (args[0] === "addr" && args[1] === "add" || args[0] === "address" && args[1] === "add") {
            const address = args[2];
            const devAt = args.indexOf("dev");
            const iface = devAt >= 0 ? args[devAt + 1] : "";
            if (!address || !iface)
                return "Error: either address or dev is missing.";
            if (iface !== "eno1" && iface !== "eno2")
                return `Cannot find device "${iface}"`;
            if (!/^\d+\.\d+\.\d+\.\d+\/\d+$/.test(address))
                return `Error: inet prefix is expected rather than "${address}".`;
            net.liveIface = iface;
            net.liveAddress = address;
            net.liveGateway = null;
            net.fromFile = false;
            net.survived = false;
            return "";
        }
        return addrShow(net);
    }
    return "Usage: ip link | ip addr | ip addr add ADDRESS dev IFACE";
}
function addrShow(net) {
    const lines = ["1: lo: <LOOPBACK,UP,LOWER_UP> mtu 65536", "    inet 127.0.0.1/8 scope host lo"];
    for (const iface of ["eno1", "eno2"]) {
        const flags = iface === "eno1" ? "<NO-CARRIER,BROADCAST,MULTICAST,UP> mtu 1500 state DOWN" : "<BROADCAST,MULTICAST,UP,LOWER_UP> mtu 1500 state UP";
        lines.push(`${iface === "eno1" ? 2 : 3}: ${iface}: ${flags}`);
        if (net.liveIface === iface && net.liveAddress)
            lines.push(`    inet ${net.liveAddress} brd 10.0.1.255 scope global ${iface}`);
    }
    return lines.join("\n");
}
function ping(net, args) {
    const host = [...args].reverse().find((arg) => !arg.startsWith("-") && !/^\d+$/.test(arg));
    if (!host)
        return "ping: usage error: Destination address required";
    const countFlag = args.indexOf("-c");
    const count = countFlag >= 0 ? Math.min(Math.max(Number(args[countFlag + 1]) || 1, 1), 4) : 2;
    const ok = host === GATEWAY && pingOk(net) && carrier(net.liveIface ?? "");
    const lines = [`PING ${host} (${host}) 56(84) bytes of data.`];
    if (!ok) {
        lines.push("", `--- ${host} ping statistics ---`, `${count} packets transmitted, 0 received, 100% packet loss, time ${count * 1000}ms`);
        return lines.join("\n");
    }
    for (let i = 1; i <= count; i++)
        lines.push(`64 bytes from ${host}: icmp_seq=${i} ttl=64 time=0.${i} ms`);
    lines.push("", `${count} packets transmitted, ${count} received, 0% packet loss`);
    return lines.join("\n");
}
function netplan(net, args) {
    if (args[0] !== "apply")
        return "netplan: usage: netplan apply";
    if (!applyFile(net))
        return `netplan: error in ${FILE}`;
    net.survived = false;
    return "";
}
function reboot(net) {
    const ok = applyFile(net);
    net.rebooted = true;
    net.survived = ok && pingOk(net) && fileCorrect(readFile(net));
    return "The system is going down for reboot NOW!\n\nUbuntu 22.04 db1 tty1\nroot@db1:~#";
}
function cat(net, args) {
    if (args.length === 0)
        return "cat: missing operand";
    return args
        .map((arg) => {
        const path = expandPath(arg);
        const text = net.files[path];
        if (text === undefined)
            return `cat: ${arg}: No such file or directory`;
        return text.replace(/\n$/, "");
    })
        .join("\n");
}
function ls(net, args) {
    const path = expandPath(args.find((arg) => !arg.startsWith("-")) ?? "/");
    if (path === "/etc/netplan")
        return "01-net.yaml";
    if (path === "/root" || path === "~")
        return net.files[NIC] === undefined ? "" : "nic.txt";
    return "etc  root";
}
function sed(net, args) {
    const expr = args.find((arg) => arg.startsWith("s/"));
    const pathArg = [...args].reverse().find((arg) => !arg.startsWith("-") && arg !== expr);
    if (!expr || !pathArg)
        return "sed: missing expression or file";
    const match = expr.match(/^s\/([^/]+)\/([^/]*)\/(g?)$/);
    if (!match)
        return `sed: -e expression #1, char 1: unknown command: \`${expr}\``;
    const path = expandPath(pathArg);
    const text = net.files[path];
    if (text === undefined)
        return `sed: can't read ${pathArg}: No such file or directory`;
    net.files[path] = text.replace(new RegExp(escapeRegExp(match[1]), match[3] === "g" ? "g" : ""), match[2]);
    if (path === FILE) {
        net.survived = false;
        net.fromFile = false;
    }
    return "";
}
function splitArgs(line) {
    const args = [];
    let cur = "";
    let quote = null;
    for (const ch of line) {
        if (quote) {
            if (ch === quote)
                quote = null;
            else
                cur += ch;
            continue;
        }
        if (ch === "'" || ch === '"') {
            quote = ch;
            continue;
        }
        if (ch === " " || ch === "\t") {
            if (cur)
                args.push(cur);
            cur = "";
            continue;
        }
        cur += ch;
    }
    if (cur)
        args.push(cur);
    return args;
}
function explodeRedirects(tokens) {
    const out = [];
    for (const token of tokens) {
        const doubled = token.match(/^(.*?)(>>)(.*)$/);
        const single = token.match(/^(.*?)(>)(.*)$/);
        const match = doubled ?? single;
        if (!match || token.startsWith("s/")) {
            out.push(token);
            continue;
        }
        if (match[1])
            out.push(match[1]);
        out.push(match[2]);
        if (match[3])
            out.push(match[3]);
    }
    return out;
}
function expandPath(path) {
    if (path === "~")
        return "/root";
    if (path.startsWith("~/"))
        return `/root/${path.slice(2)}`;
    return path;
}
function escapeRegExp(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
