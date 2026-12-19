import { tr } from "./lang.js";
const NGINX_CONF = "/etc/nginx/conf.d/shop.conf";
const ERROR_LOG = "/var/log/nginx/error.log";
function nginxConf(port) {
    return `upstream backend {
    server 10.0.2.21:${port};
}
server {
    listen 80;
    server_name shop.lab;
    location / {
        proxy_pass http://backend;
        proxy_set_header Host $host;
    }
}
`;
}
export function createMachine(incident) {
    if (incident === "laptop") {
        return {
            incident,
            files: {
                "/etc/resolv.conf": "nameserver 192.168.1.1\n",
            },
            errorLog: [],
            proved443: false,
            livePort: 443,
            sawDig: false,
            sawHosts: false,
        };
    }
    if (incident === "dns") {
        return {
            incident,
            files: {
                "/etc/hosts": "127.0.0.1 localhost\n10.0.2.10 shop.example\n",
                "/etc/resolv.conf": "nameserver 192.168.1.1\n",
            },
            errorLog: [],
            proved443: false,
            livePort: 443,
            sawDig: false,
            sawHosts: false,
        };
    }
    return {
        incident,
        files: {
            "/etc/hosts": "127.0.0.1 localhost\n10.0.0.1 shop.lab lb\n",
            [NGINX_CONF]: nginxConf(8080),
        },
        errorLog: [],
        proved443: false,
        livePort: 8080,
        sawDig: false,
        sawHosts: false,
    };
}
export function goalsFor(machine, lang = "ru") {
    if (machine.incident === "laptop") {
        const layer = machine.files["/root/layer.txt"] ?? "";
        const hasL4 = /\bL4\b/i.test(layer);
        let note;
        if (!hasL4 && /\bDNS\b/i.test(layer)) {
            note = tr(lang, "Имя превращается в адрес: dig shop.example отвечает адресом. Поломка дальше по пути.", "The name becomes an address: dig shop.example returns one. The fault is further along the path.");
        }
        else if (!hasL4 && /\bL3\b/i.test(layer)) {
            note = tr(lang, "ping до shop.example проходит, адреса и маршруты в порядке. Молчит только порт 443.", "ping to shop.example succeeds, so the address and the route are fine. Only port 443 is silent.");
        }
        else if (!hasL4 && /\b(TLS|L7)\b/i.test(layer)) {
            note = tr(lang, "Сертификат не проверялся, и код HTTP не пришёл. Смотрите, отказ это или тишина.", "The certificate was never checked, and no HTTP status arrived. See whether the port refused or stayed silent.");
        }
        return [
            {
                id: "layer",
                title: tr(lang, "Запишите уровень в ~/layer.txt: L3, L4, DNS, TLS или L7.", "Write the layer into ~/layer.txt: L3, L4, DNS, TLS, or L7."),
                done: hasL4,
                note,
            },
            {
                id: "prove",
                title: tr(lang, "Покажите, что порт 443 молчит до пятисекундного ожидания, а не отвечает отказом.", "Show that port 443 stays silent for a five-second wait, instead of refusing at once."),
                done: machine.proved443,
            },
        ];
    }
    if (machine.incident === "dns")
        return dnsGoals(machine, lang);
    const portFile = machine.files["/root/port.txt"] ?? "";
    const wrote8081 = /\b8081\b/.test(portFile);
    const wrote8080 = /\b8080\b/.test(portFile);
    const confPort = readUpstream(machine.files[NGINX_CONF] ?? "");
    const siteUp = machine.livePort === 8081;
    let siteNote;
    if (!siteUp && confPort === 8081) {
        siteNote = tr(lang, "В файле уже порт 8081, но работающий nginx держит старую конфигурацию. Её нужно перечитать.", "The file already says port 8081, but the running nginx still has the old configuration. It has to reread it.");
    }
    return [
        {
            id: "port",
            title: tr(lang, "Запишите настоящий порт приложения в ~/port.txt.", "Write the application's real port into ~/port.txt."),
            done: wrote8081,
            note: !wrote8081 && wrote8080
                ? tr(lang, "На порту 8080 приложение отвечает Connection refused: его там нет.", "On port 8080 the application answers Connection refused: nothing is listening there.")
                : undefined,
        },
        {
            id: "fix",
            title: tr(lang, "Сайт снова отвечает кодом 200.", "The site answers with status 200 again."),
            done: siteUp,
            note: siteNote,
        },
    ];
}
export function runCommand(machine, line) {
    const trimmed = line.trim();
    if (!trimmed)
        return { machine, output: "" };
    const chain = trimmed.split(/\s*&&\s*/);
    if (chain.length > 1) {
        let current = machine;
        const outputs = [];
        for (const part of chain) {
            const result = runCommand(current, part);
            current = result.machine;
            if (result.output)
                outputs.push(result.output);
            if (/test failed|command not found|No such file|syntax error/.test(result.output))
                break;
        }
        return { machine: current, output: outputs.join("\n") };
    }
    const tokens = explodeRedirects(splitArgs(trimmed));
    const redirAt = tokens.findIndex((token) => token === ">" || token === ">>");
    const redir = redirAt >= 0
        ? {
            append: tokens[redirAt] === ">>",
            path: expandPath(tokens[redirAt + 1] ?? ""),
        }
        : undefined;
    const args = redirAt >= 0 ? tokens.slice(0, redirAt) : tokens;
    const cmd = args[0] ?? "";
    if (redir && !redir.path) {
        return { machine, output: "bash: syntax error near unexpected token `newline'" };
    }
    const next = clone(machine);
    let output = "";
    const writeOut = (text) => {
        if (!redir) {
            output = text;
            return;
        }
        const prev = next.files[redir.path] ?? "";
        next.files[redir.path] = redir.append ? prev + text : text;
    };
    switch (cmd) {
        case "echo":
            writeOut(`${args.slice(1).join(" ")}\n`);
            break;
        case "printf":
            writeOut(printf(args.slice(1)));
            break;
        case "cat":
            output = cat(next, args.slice(1));
            break;
        case "tail":
            output = tail(next, args.slice(1));
            break;
        case "ping":
            output = ping(next, args.slice(1));
            break;
        case "dig":
            output = dig(next, args.slice(1));
            break;
        case "curl": {
            const curl = runCurl(next, args.slice(1));
            output = curl.output;
            break;
        }
        case "nc": {
            const nc = runNc(next, args.slice(1));
            output = nc.output;
            break;
        }
        case "sed":
            output = runSed(next, args.slice(1));
            break;
        case "nginx":
            output = runNginx(next, args.slice(1));
            break;
        case "ls":
            output = "layer.txt  port.txt".includes(args[1] ?? "")
                ? ""
                : "bin  etc  root  var";
            break;
        default:
            output = `bash: ${cmd}: command not found`;
    }
    return { machine: next, output: output.replace(/\s+$/, "") };
}
function clone(machine) {
    return {
        ...machine,
        files: { ...machine.files },
        errorLog: [...machine.errorLog],
    };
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
function printf(args) {
    if (args.length === 0)
        return "";
    const format = args[0].replace(/\\n/g, "\n");
    const values = args.slice(1);
    let index = 0;
    return format.replace(/%s/g, () => values[index++] ?? "");
}
function cat(machine, args) {
    if (args.length === 0)
        return "cat: missing operand";
    return args
        .map((arg) => {
        const path = expandPath(arg);
        if (path === "/etc/hosts" && machine.incident === "dns")
            machine.sawHosts = true;
        if (path === ERROR_LOG)
            return machine.errorLog.join("\n");
        const text = machine.files[path];
        if (text === undefined)
            return `cat: ${arg}: No such file or directory`;
        return text.replace(/\n$/, "");
    })
        .join("\n");
}
function tail(machine, args) {
    const pathArg = [...args].reverse().find((arg) => !arg.startsWith("-"));
    if (!pathArg)
        return "tail: missing operand";
    const path = expandPath(pathArg);
    const text = path === ERROR_LOG
        ? machine.errorLog.join("\n")
        : machine.files[path]?.replace(/\n$/, "");
    if (text === undefined)
        return `tail: ${pathArg}: No such file or directory`;
    const lines = text ? text.split("\n") : [];
    return lines.slice(-20).join("\n");
}
function ping(machine, args) {
    const host = [...args].reverse().find((arg) => !arg.startsWith("-") && !/^\d+$/.test(arg));
    if (!host)
        return "ping: usage error: Destination address required";
    const ip = machine.incident === "dns" ? dnsIp(machine, host) : resolveName(host);
    if (!ip)
        return `ping: ${host}: Name or service not known`;
    const countFlag = args.indexOf("-c");
    const count = countFlag >= 0 ? Math.min(Math.max(Number(args[countFlag + 1]) || 1, 1), 4) : 2;
    const alive = machine.incident !== "dns" || ip === "10.0.4.20" || ip === "127.0.0.1";
    const lines = [`PING ${host} (${ip}) 56(84) bytes of data.`];
    if (!alive) {
        lines.push("", `--- ${host} ping statistics ---`, `${count} packets transmitted, 0 received, 100% packet loss, time ${count * 1000}ms`);
        return lines.join("\n");
    }
    for (let i = 1; i <= count; i++) {
        lines.push(`64 bytes from ${ip}: icmp_seq=${i} ttl=54 time=18.${i} ms`);
    }
    lines.push("", `${count} packets transmitted, ${count} received, 0% packet loss`);
    return lines.join("\n");
}
function dig(machine, args) {
    const name = args.find((arg) => !arg.startsWith("-") && arg !== "A");
    if (!name)
        return "dig: no name given";
    if (name.replace(/\.$/, "") === "shop.example") {
        if (machine.incident === "dns") {
            machine.sawDig = true;
            return `;; ANSWER SECTION:\nshop.example.\t\t300\tIN\tA\t10.0.4.20`;
        }
        return `;; ANSWER SECTION:\nshop.example.\t\t300\tIN\tA\t198.51.100.20`;
    }
    return `;; ANSWER SECTION:\n; ${name}: no answer`;
}
function dnsGoals(machine, lang) {
    const wrote = machine.files["/root/address.txt"] ?? "";
    const stale = /\b10\.0\.2\.10\b/.test(wrote);
    const fresh = /\b10\.0\.4\.20\b/.test(wrote);
    const looked = machine.sawDig && machine.sawHosts;
    const current = shopAddress(machine);
    let note;
    if (stale && !looked) {
        note = tr(lang, "В файле уже адрес, но dig и /etc/hosts ещё не смотрели вместе. Файл можно переписать.", "The file already has an address, but dig and /etc/hosts have not been read together yet. The file can be rewritten.");
    }
    else if (!stale && fresh) {
        note = tr(lang, "10.0.4.20 — это ответ dig. Процесс читает /etc/hosts раньше DNS, и там shop.example всё ещё на другом адресе.", "10.0.4.20 is what dig returns. The process reads /etc/hosts before DNS, and shop.example is still on another address there.");
    }
    else if (!stale && /198\.51\.100\.20/.test(wrote)) {
        note = tr(lang, "198.51.100.20 — адрес CDN из другой заявки. Здесь имя уводит на выключенную машину.", "198.51.100.20 is the CDN address from the other incident. Here the name leads to a machine that is off.");
    }
    let fixNote;
    if (current !== "10.0.4.20" && current !== "10.0.2.10") {
        fixNote = tr(lang, "Магазин отвечает на 10.0.4.20. Этот адрес печатает dig.", "The shop answers on 10.0.4.20. That is the address dig prints.");
    }
    return [
        {
            id: "address",
            title: tr(lang, "Запишите в ~/address.txt адрес, на который имя ведёт процесс.", "Write into ~/address.txt the address the name sends the process to."),
            done: stale && looked,
            note,
        },
        {
            id: "fix",
            title: tr(lang, "Запрос по имени shop.example доходит до магазина.", "A request by the name shop.example reaches the shop."),
            done: current === "10.0.4.20",
            note: fixNote,
        },
    ];
}
function hostsLine(machine, name) {
    for (const line of (machine.files["/etc/hosts"] ?? "").split("\n")) {
        const trimmed = line.trim();
        if (!trimmed || trimmed.startsWith("#"))
            continue;
        const [ip, ...names] = trimmed.split(/\s+/);
        if (names.includes(name))
            return ip;
    }
    return null;
}
function shopAddress(machine) {
    return hostsLine(machine, "shop.example") ?? "10.0.4.20";
}
function dnsIp(machine, host) {
    const bare = host.replace(/\.$/, "");
    if (/^\d+\.\d+\.\d+\.\d+$/.test(bare))
        return bare;
    const fromHosts = hostsLine(machine, bare);
    if (fromHosts)
        return fromHosts;
    if (bare === "shop.example")
        return "10.0.4.20";
    if (bare === "localhost")
        return "127.0.0.1";
    return null;
}
function resolveName(host) {
    const bare = host.replace(/\.$/, "");
    if (bare === "shop.example")
        return "198.51.100.20";
    if (bare === "localhost" || bare === "shop.lab" || bare === "lb")
        return "10.0.0.1";
    if (/^\d+\.\d+\.\d+\.\d+$/.test(bare))
        return bare;
    return null;
}
function parseRequest(args) {
    let connectTimeout;
    const positionals = [];
    for (let i = 0; i < args.length; i++) {
        const arg = args[i];
        if (arg === "--connect-timeout" || arg === "-m" || arg === "--max-time") {
            const value = Number(args[++i]);
            if (!Number.isFinite(value))
                return { error: "curl: option requires a number" };
            connectTimeout = value;
            continue;
        }
        if (arg.startsWith("--connect-timeout=")) {
            connectTimeout = Number(arg.split("=")[1]);
            continue;
        }
        if (arg === "-w" || arg === "-o") {
            i++;
            continue;
        }
        if (arg.startsWith("-"))
            continue;
        positionals.push(arg);
    }
    const raw = positionals[0];
    if (!raw)
        return { error: "curl: try 'curl --help'" };
    return { url: parseUrl(raw), connectTimeout };
}
function parseUrl(raw) {
    const withScheme = /^https?:\/\//.test(raw) ? raw : `http://${raw}`;
    const match = withScheme.match(/^(https?):\/\/([^/:]+)(?::(\d+))?(\/.*)?$/);
    if (!match) {
        return { scheme: "http", host: raw, port: 80, path: "/" };
    }
    const scheme = match[1];
    return {
        scheme,
        host: match[2],
        port: match[3] ? Number(match[3]) : scheme === "https" ? 443 : 80,
        path: match[4] ?? "/",
    };
}
function runCurl(machine, args) {
    const parsed = parseRequest(args);
    if ("error" in parsed)
        return { output: parsed.error };
    const { url, connectTimeout } = parsed;
    const ip = machine.incident === "dns" ? dnsIp(machine, url.host) : resolveName(url.host);
    if (!ip) {
        return { output: `curl: (6) Could not resolve host: ${url.host}` };
    }
    if (machine.incident === "dns") {
        if (ip === "10.0.4.20")
            return { output: "HTTP/1.1 200 OK\nServer: nginx\n\ncatalog" };
        if (ip === "10.0.2.10") {
            return {
                output: [
                    `* Trying ${ip}:${url.port}...`,
                    "* Connection timed out after 5000 milliseconds",
                    `curl: (28) Failed to connect to ${url.host} port ${url.port} after 5000 ms: Timeout was reached`,
                ].join("\n"),
            };
        }
        return { output: `curl: (7) Failed to connect to ${url.host} port ${url.port} after 4 ms: Couldn't connect to server` };
    }
    if (machine.incident === "laptop") {
        if (ip === "198.51.100.20" && url.port === 443) {
            const waited = (connectTimeout ?? 300) * 1000;
            if (connectTimeout === 5)
                machine.proved443 = true;
            return {
                output: [
                    `* Trying ${ip}:${url.port}...`,
                    `* Connection timed out after ${waited} milliseconds`,
                    `curl: (28) Failed to connect to ${url.host} port 443 after ${waited} ms: Timeout was reached`,
                ].join("\n"),
            };
        }
        if (url.port === 80) {
            return {
                output: `curl: (7) Failed to connect to ${url.host} port 80 after 8 ms: Couldn't connect to server`,
            };
        }
        return { output: `curl: (6) Could not resolve host: ${url.host}` };
    }
    const directApp = ip === "10.0.2.21";
    if (directApp) {
        if (url.port === 8081) {
            return { output: "HTTP/1.1 200 OK\nServer: gunicorn\n\ncatalog from app1" };
        }
        return {
            output: `curl: (7) Failed to connect to ${url.host} port ${url.port} after 4 ms: Couldn't connect to server`,
        };
    }
    const viaProxy = ip === "10.0.0.1" || url.host === "localhost";
    if (!viaProxy || url.port !== 80) {
        return {
            output: `curl: (7) Failed to connect to ${url.host} port ${url.port} after 4 ms: Couldn't connect to server`,
        };
    }
    if (machine.livePort !== 8081) {
        machine.errorLog.push(`connect() failed (111: Connection refused) while connecting to upstream, upstream: "http://10.0.2.21:${machine.livePort}${url.path}"`);
        return {
            output: "HTTP/1.1 502 Bad Gateway\nServer: nginx\nContent-Type: text/html",
        };
    }
    return { output: "HTTP/1.1 200 OK\nServer: nginx\n\ncatalog from app1" };
}
function runNc(machine, args) {
    let wait;
    const positionals = [];
    for (let i = 0; i < args.length; i++) {
        const arg = args[i];
        if (arg === "-w") {
            wait = Number(args[++i]);
            continue;
        }
        if (arg.startsWith("-w") && arg.length > 2) {
            wait = Number(arg.slice(2));
            continue;
        }
        if (arg.startsWith("-"))
            continue;
        positionals.push(arg);
    }
    const host = positionals[0];
    const portSpec = positionals[1];
    if (!host || !portSpec)
        return { output: "nc: missing hostname or port" };
    const ip = resolveName(host);
    if (!ip)
        return { output: `nc: getaddrinfo: Name or service not known` };
    const ports = expandPorts(portSpec);
    if ("error" in ports)
        return { output: ports.error };
    const lines = ports.ports.map((port) => describePort(machine, host, ip, port, wait));
    if (machine.incident === "laptop" && ports.ports.includes(443) && wait === 5 && ip === "198.51.100.20") {
        machine.proved443 = true;
    }
    return { output: lines.join("\n") };
}
function expandPorts(spec) {
    if (/^\d+$/.test(spec))
        return { ports: [Number(spec)] };
    const range = spec.match(/^(\d+)-(\d+)$/);
    if (!range)
        return { error: `nc: invalid port ${spec}` };
    const start = Number(range[1]);
    const end = Number(range[2]);
    if (end < start || end - start > 24) {
        return { error: "nc: port range is too wide, narrow it to a couple dozen ports" };
    }
    return { ports: Array.from({ length: end - start + 1 }, (_, i) => start + i) };
}
function describePort(machine, host, ip, port, wait) {
    if (machine.incident === "laptop" && ip === "198.51.100.20" && port === 443) {
        const seconds = wait ?? 300;
        return `nc: connect to ${host} port 443 (tcp) timed out: Operation now in progress (${seconds}s)`;
    }
    if (machine.incident === "lb" && ip === "10.0.2.21" && port === 8081) {
        return `Connection to ${host} ${port} port [tcp/*] succeeded!`;
    }
    return `nc: connect to ${host} port ${port} (tcp) failed: Connection refused`;
}
function runSed(machine, args) {
    const expr = args.find((arg) => arg.startsWith("s/"));
    const pathArg = [...args].reverse().find((arg) => !arg.startsWith("-") && arg !== expr);
    if (!expr || !pathArg)
        return "sed: missing expression or file";
    const match = expr.match(/^s\/([^/]+)\/([^/]*)\/(g?)$/);
    if (!match)
        return `sed: -e expression #1, char 1: unknown command: \`${expr}\``;
    const path = expandPath(pathArg);
    const text = machine.files[path];
    if (text === undefined)
        return `sed: can't read ${pathArg}: No such file or directory`;
    const pattern = new RegExp(escapeRegExp(match[1]), match[3] === "g" ? "g" : "");
    machine.files[path] = text.replace(pattern, match[2]);
    return "";
}
function runNginx(machine, args) {
    if (machine.incident !== "lb")
        return "bash: nginx: command not found";
    const conf = machine.files[NGINX_CONF] ?? "";
    const port = readUpstream(conf);
    if (args[0] === "-t") {
        if (port === null) {
            return "nginx: [emerg] invalid upstream in /etc/nginx/conf.d/shop.conf\nnginx: configuration file /etc/nginx/nginx.conf test failed";
        }
        return "nginx: the configuration file /etc/nginx/nginx.conf syntax is ok\nnginx: configuration file /etc/nginx/nginx.conf test is successful";
    }
    if (args[0] === "-s" && args[1] === "reload") {
        if (port === null) {
            return "nginx: [emerg] invalid upstream in /etc/nginx/conf.d/shop.conf\nnginx: configuration file /etc/nginx/nginx.conf test failed";
        }
        machine.livePort = port;
        return "nginx: signal process started (reload)";
    }
    return "nginx: usage: nginx -t | nginx -s reload";
}
function readUpstream(conf) {
    const match = conf.match(/server\s+10\.0\.2\.21:(\d+)/);
    return match ? Number(match[1]) : null;
}
function escapeRegExp(value) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
