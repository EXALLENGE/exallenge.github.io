import { tr } from "./lang.js";
const CAUSE = "/root/cause.txt";
const PG_LOG = "/var/log/postgresql/postgresql.log";
const ACCESS_LOG = "/var/log/api/access.log.1";
function blank(kind, extra = {}) {
    return {
        kind,
        files: {},
        sawTop: false,
        sawVmstat: false,
        sawFree: false,
        sawDf: false,
        sawDu: false,
        sawDmesg: false,
        sawLog: false,
        backupRunning: false,
        logPresent: false,
        linkVersion: "2.3.0",
        runningVersion: "2.3.0",
        apiBounced: false,
        ...extra,
    };
}
export function createHost(kind) {
    if (kind === "disk") {
        return blank(kind, {
            files: {
                "/opt/api/2.3.0/VERSION": "2.3.0\n",
                "/opt/api/current/VERSION": "2.3.0\n",
            },
            backupRunning: true,
        });
    }
    if (kind === "full") {
        return blank(kind, {
            files: {
                "/opt/api/2.3.0/VERSION": "2.3.0\n",
                "/opt/api/current/VERSION": "2.3.0\n",
                [PG_LOG]: "2026-12-13 03:11:02 UTC ERROR:  could not extend file \"base/16384/2619\": No space left on device\n",
            },
            logPresent: true,
        });
    }
    if (kind === "oom") {
        return blank(kind, {
            files: {
                "/opt/api/2.3.0/VERSION": "2.3.0\n",
                "/opt/api/2.3.1/VERSION": "2.3.1\n",
                "/opt/api/current/VERSION": "2.3.1\n",
            },
            linkVersion: "2.3.1",
            runningVersion: "2.3.1",
        });
    }
    return blank(kind, {
        files: {
            "/opt/api/2.3.0/VERSION": "2.3.0\n",
            "/opt/api/2.3.1/VERSION": "2.3.1\n",
            "/opt/api/current/VERSION": "2.3.1\n",
        },
        linkVersion: "2.3.1",
        runningVersion: "2.3.1",
    });
}
export function goalsFor(host, lang = "ru") {
    const cause = diagnose(host, lang);
    return [
        {
            id: "cause",
            title: host.kind === "full"
                ? tr(lang, "Запишите в ~/cause.txt ресурс и файл, который занял место. Ресурс — disk.", "Write the resource and the file that filled the disk into ~/cause.txt. The resource is disk.")
                : tr(lang, "Запишите в ~/cause.txt ресурс и процесс. Ресурс — cpu, disk или memory.", "Write the resource and the process into ~/cause.txt. The resource is cpu, disk, or memory."),
            done: cause.done,
            note: cause.note,
        },
        {
            id: "fix",
            title: host.kind === "disk"
                ? tr(lang, "Оформление заказа снова отвечает быстро.", "Checkout answers quickly again.")
                : host.kind === "full"
                    ? tr(lang, "На /var снова есть свободное место.", "There is free space on /var again.")
                    : host.kind === "oom"
                        ? tr(lang, "api отвечает быстро на предыдущей сборке и больше не занимает всю память.", "api answers quickly on the previous build and no longer takes all the memory.")
                        : tr(lang, "api отвечает быстро на предыдущей сборке.", "api answers quickly on the previous build."),
            done: fixed(host),
            note: fixNote(host, lang),
        },
    ];
}
export function runHost(host, line, lang = "ru") {
    const trimmed = line.trim();
    if (!trimmed)
        return { host, output: "" };
    if (trimmed.includes("|")) {
        return {
            host,
            output: tr(lang, "Конвейеры здесь не запускаются. top -bn1 уже печатает один кадр.", "Pipes are not run here. top -bn1 already prints one frame."),
        };
    }
    const chain = trimmed.split(/\s*&&\s*/);
    if (chain.length > 1) {
        let current = host;
        const outputs = [];
        for (const part of chain) {
            const result = runHost(current, part, lang);
            current = result.host;
            if (result.output)
                outputs.push(result.output);
            if (/command not found|No such file|syntax error|No such process|not found/.test(result.output))
                break;
        }
        return { host: current, output: outputs.join("\n") };
    }
    const tokens = explodeRedirects(splitArgs(trimmed));
    const redirAt = tokens.findIndex((token) => token === ">" || token === ">>");
    const redir = redirAt >= 0
        ? { append: tokens[redirAt] === ">>", path: expandPath(tokens[redirAt + 1] ?? "") }
        : undefined;
    const args = redirAt >= 0 ? tokens.slice(0, redirAt) : tokens;
    const cmd = args[0] ?? "";
    if (redir && !redir.path) {
        return { host, output: "bash: syntax error near unexpected token `newline'" };
    }
    const next = clone(host);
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
        case "cat":
            output = cat(next, args.slice(1));
            break;
        case "ls":
            output = ls(next, args.slice(1));
            break;
        case "df":
            next.sawDf = true;
            output = df(next);
            break;
        case "du":
            output = du(next, args.slice(1));
            break;
        case "rm":
            output = rm(next, args.slice(1), lang);
            break;
        case "dmesg":
            next.sawDmesg = true;
            output = dmesg(next);
            break;
        case "top":
            next.sawTop = true;
            output = top(next);
            break;
        case "vmstat": {
            const stat = vmstat(next, args.slice(1));
            if (stat.live)
                next.sawVmstat = true;
            output = stat.output;
            break;
        }
        case "free":
            next.sawFree = true;
            output = free(next, args.slice(1));
            break;
        case "nproc":
            output = "2";
            break;
        case "uptime":
            output = uptime(next);
            break;
        case "ps":
            output = ps(next);
            break;
        case "kill":
        case "killall":
        case "pkill":
            output = kill(next, args.slice(1), lang);
            break;
        case "systemctl":
            output = systemctl(next, args.slice(1), lang);
            break;
        case "ln":
            output = link(next, args.slice(1), lang);
            break;
        case "readlink":
            output = readlink(next, args.slice(1));
            break;
        case "api":
            output = args.includes("--version") || args.includes("-v")
                ? `api ${next.runningVersion}`
                : tr(lang, "api уже запущен. Версию процесса печатает api --version.", "api is already running. api --version prints the process version.");
            break;
        case "curl":
            output = curl(next, args.slice(1));
            break;
        case "cd":
            output = "";
            break;
        default:
            output = `bash: ${cmd}: command not found`;
    }
    if (redir && cmd !== "echo") {
        writeOut(output.endsWith("\n") ? output : `${output}\n`);
        output = "";
    }
    return { host: next, output: output.replace(/\s+$/, "") };
}
function fixed(host) {
    if (host.kind === "disk")
        return !host.backupRunning;
    if (host.kind === "full")
        return !host.logPresent;
    return host.runningVersion === "2.3.0";
}
function fixNote(host, lang) {
    if (fixed(host))
        return undefined;
    if (host.kind === "disk") {
        return host.apiBounced
            ? tr(lang, "api перезапущен и снова в D. pg_dump всё ещё пишет на диск, поэтому checkout ждёт.", "api was restarted and is in D again. pg_dump is still writing to disk, so checkout waits.")
            : undefined;
    }
    if (host.kind === "full") {
        return host.apiBounced
            ? tr(lang, "Перезапуск не освободил /var. Файл access.log.1 всё ещё занимает место.", "The restart did not free /var. The file access.log.1 is still taking the space.")
            : undefined;
    }
    if (host.kind === "oom" && host.linkVersion !== host.runningVersion) {
        return tr(lang, `Ссылка /opt/api/current уже на ${host.linkVersion}, а работает всё ещё ${host.runningVersion}. Процесс подхватывает ссылку только после перезапуска.`, `/opt/api/current already points at ${host.linkVersion}, but ${host.runningVersion} is still running. The process picks up the link only after a restart.`);
    }
    if (host.kind === "oom" && host.apiBounced) {
        return tr(lang, "Перезапуск поднял ту же версию 2.3.1. Она снова занимает память, dmesg пишет oom-kill.", "The restart brought the same version 2.3.1 back. It takes the memory again, and dmesg reports oom-kill.");
    }
    if (host.linkVersion !== host.runningVersion) {
        return tr(lang, `Ссылка /opt/api/current уже на ${host.linkVersion}, а работает всё ещё ${host.runningVersion}. Процесс подхватывает ссылку только после перезапуска.`, `/opt/api/current already points at ${host.linkVersion}, but ${host.runningVersion} is still running. The process picks up the link only after a restart.`);
    }
    return host.apiBounced
        ? tr(lang, "Перезапуск поднял ту же версию 2.3.1. Она снова занимает оба ядра.", "The restart brought the same version 2.3.1 back. It is using both cores again.")
        : undefined;
}
function diagnose(host, lang) {
    const text = (host.files[CAUSE] ?? "").toLowerCase();
    if (!text.trim())
        return { done: false };
    const disk = /\b(disk|iowait|io)\b|i\/o/.test(text);
    const cpu = /\bcpu\b/.test(text);
    const memory = /\b(memory|mem|ram|swap)\b/.test(text);
    const dump = /pg[-_]?dump/.test(text);
    const backup = /\bbackup\b/.test(text);
    const api = /\bapi\b/.test(text);
    const postgres = /postgres/.test(text);
    const looked = host.sawTop && host.sawVmstat;
    const early = {
        done: false,
        note: tr(lang, "В файле уже ответ, но top и vmstat с интервалом ещё не запускали. Цель закрывается по выводу этих команд. Файл можно переписать.", "The file already has an answer, but top and an interval vmstat have not been run yet. The goal closes on their output. The file can be rewritten."),
    };
    if (host.kind === "disk") {
        if (disk && dump)
            return looked ? { done: true } : early;
        if (cpu && !disk) {
            return { done: false, note: tr(lang, "В строке %Cpu почти всё время wa, us — единицы. Процессор ждёт, ядра не заняты.", "In %Cpu almost all the time is wa, and us is tiny. The CPU is waiting, the cores are not busy.") };
        }
        if (memory && !disk) {
            return {
                done: false,
                note: tr(lang, "Маленький free — это кэш. В free -h смотрите available, в vmstat столбцы si и so: своп тут нулевой.", "A small free is the cache. In free -h read available, and in vmstat the si and so columns: swap here is zero."),
            };
        }
        if (disk && api) {
            return { done: false, note: tr(lang, "api в состоянии D и почти без %CPU: он сам ждёт диск. Пишет на него pg_dump.", "api is in state D with almost no %CPU: it is waiting on the disk. pg_dump is the one writing to it.") };
        }
        if (disk && postgres) {
            return { done: false, note: tr(lang, "postgres тоже в D, потому что отдаёт данные дампу. Останавливать нужно pg_dump.", "postgres is in D too, because it is feeding the dump. The process to stop is pg_dump.") };
        }
        if (disk && backup) {
            return { done: false, note: tr(lang, "Так называется юнит, а в таблице top процесс подписан pg_dump.", "That is the unit name. In the top table the process is labeled pg_dump.") };
        }
        if (disk)
            return { done: false, note: tr(lang, "Ресурс верный. В файл ещё нужно имя процесса из столбца COMMAND.", "The resource is right. The file still needs the process name from the COMMAND column.") };
        if (dump || api || postgres) {
            return { done: false, note: tr(lang, "Процесс есть, а ресурса нет. В файл нужны оба: cpu, disk или memory и имя процесса.", "The process is there, the resource is not. The file needs both: cpu, disk, or memory, and the process name.") };
        }
        return { done: false };
    }
    if (host.kind === "full")
        return diagnoseFull(host, lang, text);
    if (host.kind === "oom")
        return diagnoseOom(host, lang, text);
    if (cpu && api)
        return looked ? { done: true } : early;
    if (disk && !cpu) {
        return { done: false, note: tr(lang, "Диск свободен: wa около нуля, и в vmstat столбец b тоже ноль.", "The disk is free: wa is about zero, and the vmstat column b is zero too.") };
    }
    if (memory && !cpu) {
        return { done: false, note: tr(lang, "available больше половины памяти, swap пустой. Память checkout не держит.", "available is more than half the memory, and swap is empty. Memory is not what holds checkout.") };
    }
    if (cpu && dump) {
        return { done: false, note: tr(lang, "pg_dump на этой машине не запущен. Оба ядра занимает api, состояние R.", "pg_dump is not running on this machine. api is using both cores, in state R.") };
    }
    if (cpu && postgres) {
        return { done: false, note: tr(lang, "postgres почти без %CPU. В состоянии R сидит api, около 200% на двух ядрах.", "postgres has almost no %CPU. api is the one in state R, about 200% on two cores.") };
    }
    if (cpu)
        return { done: false, note: tr(lang, "Ресурс верный. Процесс, который занимает процессор, — api.", "The resource is right. The process using the CPU is api.") };
    if (api || dump || postgres) {
        return { done: false, note: tr(lang, "Процесс есть, а ресурса нет. В файл нужны оба: cpu, disk или memory и имя процесса.", "The process is there, the resource is not. The file needs both: cpu, disk, or memory, and the process name.") };
    }
    return { done: false };
}
function diagnoseFull(host, lang, text) {
    const disk = /\b(disk|iowait|io)\b|i\/o/.test(text);
    const cpu = /\bcpu\b/.test(text);
    const memory = /\b(memory|mem|ram|swap)\b/.test(text);
    const dump = /pg[-_]?dump/.test(text);
    const file = /access\.log/.test(text);
    const postgres = /postgres/.test(text);
    const looked = host.sawDf && (host.sawDu || host.sawLog);
    if (!text.trim())
        return { done: false };
    if (disk && file) {
        return looked
            ? { done: true }
            : { done: false, note: tr(lang, "В файле уже ответ, но df и каталог с логом ещё не смотрели. Файл можно переписать.", "The file already has the answer, but df and the log directory have not been read yet. The file can be rewritten.") };
    }
    if (cpu && !disk) {
        return { done: false, note: tr(lang, "В %Cpu почти всё id, wa около нуля. Место на /var смотрит df.", "In %Cpu almost everything is id, and wa is about zero. df is what shows space on /var.") };
    }
    if (memory && !disk) {
        return { done: false, note: tr(lang, "available больше половины памяти. /var заполнен на 100%, ошибка в логе postgres — no space left on device.", "available is more than half the memory. /var is 100% full, and the postgres log says no space left on device.") };
    }
    if (dump) {
        return { done: false, note: tr(lang, "pg_dump на этой машине не запущен. Место занимает старый лог.", "pg_dump is not running on this machine. An old log is what takes the space.") };
    }
    if (disk && postgres && !file) {
        return { done: false, note: tr(lang, "postgres пишет ошибку, потому что писать некуда. Место занимает /var/log/api/access.log.1.", "postgres reports the error because there is nowhere to write. The space is taken by /var/log/api/access.log.1.") };
    }
    if (disk)
        return { done: false, note: tr(lang, "Ресурс верный. В файл ещё нужно имя файла, который занимает /var.", "The resource is right. The file still needs the name of the file that fills /var.") };
    return { done: false };
}
function diagnoseOom(host, lang, text) {
    const disk = /\b(disk|iowait|io)\b|i\/o/.test(text);
    const cpu = /\bcpu\b/.test(text);
    const memory = /\b(memory|mem|ram|swap)\b/.test(text);
    const dump = /pg[-_]?dump/.test(text);
    const api = /\bapi\b/.test(text);
    const looked = host.sawTop && host.sawDmesg;
    if (!text.trim())
        return { done: false };
    if (memory && api) {
        return looked
            ? { done: true }
            : { done: false, note: tr(lang, "В файле уже ответ, но top и dmesg ещё не смотрели. Маленький available сам по себе цель не закрывает. Файл можно переписать.", "The file already has the answer, but top and dmesg have not been read yet. A small available does not close the goal by itself. The file can be rewritten.") };
    }
    if (cpu && !memory) {
        return { done: false, note: tr(lang, "us далеко не 100. Большой столбец — RES у api, а dmesg пишет oom-kill этого процесса.", "us is nowhere near 100. The large column is RES of api, and dmesg reports an oom-kill of that process.") };
    }
    if (disk && !memory) {
        return { done: false, note: tr(lang, "wa около нуля. Память кончилась: available маленький, swap занят, в dmesg строка oom-kill.", "wa is about zero. Memory ran out: available is tiny, swap is in use, and dmesg has an oom-kill line.") };
    }
    if (dump) {
        return { done: false, note: tr(lang, "pg_dump на этой машине не запущен. Память держит api.", "pg_dump is not running on this machine. api is what holds the memory.") };
    }
    if (memory)
        return { done: false, note: tr(lang, "Ресурс верный. Процесс из строки oom-kill — api.", "The resource is right. The process in the oom-kill line is api.") };
    if (api) {
        return { done: false, note: tr(lang, "Процесс есть, а ресурса нет. В файл нужны оба: memory и api.", "The process is there, the resource is not. The file needs both: memory and api.") };
    }
    return { done: false };
}
function clone(host) {
    return { ...host, files: { ...host.files } };
}
function load(host) {
    if (host.kind === "disk")
        return host.backupRunning ? "6.40, 4.80, 2.10" : "0.48, 3.20, 2.05";
    if (host.kind === "cpu" && host.runningVersion !== "2.3.0")
        return "2.35, 1.90, 0.70";
    if (host.kind === "oom" && host.runningVersion !== "2.3.0")
        return "1.20, 1.05, 0.70";
    if (host.kind === "full" && host.logPresent)
        return "0.62, 0.40, 0.30";
    return "0.22, 1.10, 0.64";
}
function uptime(host) {
    return ` 03:14:07 up 14 days,  2 users,  load average: ${load(host)}`;
}
function top(host) {
    const head = [
        `top - 03:14:07 up 14 days,  2 users,  load average: ${load(host)}`,
        tasks(host),
        cpuLine(host),
        memLine(host),
        swapLine(host),
        "",
        "    PID USER      PR  NI    VIRT    RES    SHR S  %CPU  %MEM     TIME+ COMMAND",
    ];
    return [...head, ...procLines(host)].join("\n");
}
function tasks(host) {
    if (host.kind === "disk" && host.backupRunning) {
        return "Tasks: 94 total,   0 running,  94 sleeping,   0 stopped,   0 zombie";
    }
    if (host.kind === "cpu" && host.runningVersion !== "2.3.0") {
        return "Tasks: 91 total,   1 running,  90 sleeping,   0 stopped,   0 zombie";
    }
    if (host.kind === "oom" && host.runningVersion !== "2.3.0") {
        return "Tasks: 92 total,   1 running,  91 sleeping,   0 stopped,   0 zombie";
    }
    return "Tasks: 90 total,   1 running,  89 sleeping,   0 stopped,   0 zombie";
}
function cpuLine(host) {
    if (host.kind === "disk" && host.backupRunning) {
        return "%Cpu(s):  5.8 us,  7.4 sy,  0.0 ni,  3.1 id, 83.2 wa,  0.0 hi,  0.5 si,  0.0 st";
    }
    if (host.kind === "cpu" && host.runningVersion !== "2.3.0") {
        return "%Cpu(s): 96.2 us,  2.8 sy,  0.0 ni,  0.6 id,  0.2 wa,  0.0 hi,  0.2 si,  0.0 st";
    }
    if (host.kind === "oom" && host.runningVersion !== "2.3.0") {
        return "%Cpu(s): 22.0 us,  6.4 sy,  0.0 ni, 68.2 id,  0.4 wa,  0.0 hi,  3.0 si,  0.0 st";
    }
    return "%Cpu(s):  3.2 us,  1.4 sy,  0.0 ni, 94.8 id,  0.4 wa,  0.0 hi,  0.2 si,  0.0 st";
}
function memLine(host) {
    if (host.kind === "disk" && host.backupRunning) {
        return "MiB Mem :   3906.2 total,    118.6 free,   2144.0 used,   1643.6 buff/cache";
    }
    if (host.kind === "cpu" && host.runningVersion !== "2.3.0") {
        return "MiB Mem :   3906.2 total,   1480.0 free,    920.0 used,   1506.2 buff/cache";
    }
    if (host.kind === "oom" && host.runningVersion !== "2.3.0") {
        return "MiB Mem :   3906.2 total,     40.0 free,   3620.0 used,    246.2 buff/cache";
    }
    return "MiB Mem :   3906.2 total,   1602.0 free,    860.0 used,   1444.2 buff/cache";
}
function swapLine(host) {
    if (host.kind === "oom" && host.runningVersion !== "2.3.0") {
        return "MiB Swap:   2048.0 total,    100.0 free,   1948.0 used.     90.0 avail Mem";
    }
    const avail = host.kind === "disk" && host.backupRunning ? "3012.4" : "2860.0";
    return `MiB Swap:   2048.0 total,   2048.0 free,      0.0 used.   ${avail} avail Mem`;
}
function procLines(host) {
    if (host.kind === "disk" && host.backupRunning) {
        return [
            "    812 root      20   0  186432  42112   6400 D   4.0   1.1   6:18.44 pg_dump",
            "    441 app       20   0  812336 192440  18420 D   1.6   4.8  41:02.11 api",
            "    188 postgres  20   0  320112  88440  22100 D   1.2   2.2  12:44.90 postgres",
            "      1 root      20   0  168832  12880   8120 S   0.0   0.3   0:18.04 systemd",
        ];
    }
    if (host.kind === "disk") {
        return [
            "    441 app       20   0  812336 192440  18420 S   1.1   4.8  41:02.40 api",
            "    188 postgres  20   0  320112  64220  20100 S   0.4   1.6  12:45.02 postgres",
            "      1 root      20   0  168832  12880   8120 S   0.0   0.3   0:18.04 systemd",
        ];
    }
    if (host.kind === "cpu" && host.runningVersion !== "2.3.0") {
        return [
            "    550 app       20   0  990112 240220  20110 R 198.4   6.0  12:08.33 api",
            "    188 postgres  20   0  320112  64220  18000 S   1.1   1.6   8:12.01 postgres",
            "      1 root      20   0  168832  12880   8120 S   0.0   0.3   0:18.04 systemd",
        ];
    }
    if (host.kind === "oom" && host.runningVersion !== "2.3.0") {
        return [
            "    550 app       20   0 4120332 3481664  12040 R  22.0  87.4  18:44.02 api",
            "    188 postgres  20   0  320112  64220  18000 S   1.1   1.6   8:12.01 postgres",
            "      1 root      20   0  168832  12880   8120 S   0.0   0.3   0:18.04 systemd",
        ];
    }
    return [
        "    550 app       20   0  812440 188220  18440 S   1.4   4.7  12:09.10 api",
        "    188 postgres  20   0  320112  64220  18000 S   0.6   1.6   8:12.20 postgres",
        "      1 root      20   0  168832  12880   8120 S   0.0   0.3   0:18.04 systemd",
    ];
}
function ps(host) {
    const header = "USER         PID %CPU %MEM STAT COMMAND";
    return [header, ...procLines(host).map(psLine)].join("\n");
}
function psLine(line) {
    const parts = line.trim().split(/\s+/);
    const [pid, user, , , , , , stat, cpu, mem, , command] = parts;
    return `${user.padEnd(12)} ${pid.padStart(5)} ${cpu.padStart(5)} ${mem.padStart(5)} ${stat.padEnd(4)} ${command}`;
}
const VM_WIDTHS = [2, 2, 7, 7, 7, 8, 5, 5, 6, 6, 5, 5, 3, 3, 3, 3, 3];
function vmLine(cells) {
    return cells.map((cell, index) => String(cell).padStart(VM_WIDTHS[index] ?? 4)).join(" ");
}
const VM_HEADER = [
    "procs -----------memory---------- ---swap-- -----io---- -system-- ------cpu-----",
    vmLine(["r", "b", "swpd", "free", "buff", "cache", "si", "so", "bi", "bo", "in", "cs", "us", "sy", "id", "wa", "st"]),
].join("\n");
function vmstat(host, args) {
    const nums = positionals(args).map(Number).filter((n) => Number.isFinite(n) && n > 0);
    const delay = nums[0];
    const count = nums[1];
    const average = vmLine([0, 0, 0, 1800000, 48000, 980000, 0, 0, 2, 12, 110, 220, 8, 2, 89, 1, 0]);
    const live = liveRows(host);
    if (!delay)
        return { output: `${VM_HEADER}\n${average}`, live: false };
    const samples = count === undefined ? 3 : Math.min(Math.max(Math.floor(count), 1), 5);
    const rows = [average];
    for (let i = 1; i < samples; i++)
        rows.push(live[(i - 1) % live.length]);
    return { output: [VM_HEADER, ...rows].join("\n"), live: samples >= 2 };
}
function liveRows(host) {
    if (host.kind === "disk" && host.backupRunning) {
        return [
            vmLine([0, 2, 0, 121440, 51020, 1680440, 0, 0, 12, 18240, 980, 1400, 6, 8, 3, 83, 0]),
            vmLine([1, 2, 0, 119020, 51110, 1698800, 0, 0, 20, 19110, 990, 1480, 5, 7, 4, 84, 0]),
        ];
    }
    if (host.kind === "cpu" && host.runningVersion !== "2.3.0") {
        return [
            vmLine([2, 0, 0, 1510000, 42000, 1500000, 0, 0, 0, 8, 400, 900, 96, 3, 1, 0, 0]),
            vmLine([2, 0, 0, 1508000, 42040, 1502000, 0, 0, 0, 4, 420, 940, 97, 2, 1, 0, 0]),
        ];
    }
    if (host.kind === "oom" && host.runningVersion !== "2.3.0") {
        return [
            vmLine([1, 0, 1990000, 41000, 8000, 246000, 140, 90, 4, 20, 800, 2100, 22, 6, 68, 0, 0]),
            vmLine([1, 0, 1994000, 39000, 8200, 244000, 160, 70, 2, 18, 840, 2200, 21, 7, 69, 0, 0]),
        ];
    }
    return [
        vmLine([0, 0, 0, 1640000, 46000, 1440000, 0, 0, 0, 6, 180, 320, 3, 1, 95, 0, 0]),
        vmLine([0, 0, 0, 1642000, 46020, 1438000, 0, 0, 1, 4, 160, 300, 2, 1, 96, 0, 0]),
    ];
}
function free(host, args) {
    const human = args.includes("-h") || args.includes("--human");
    if (host.kind === "disk" && host.backupRunning) {
        return human
            ? `               total        used        free      shared  buff/cache   available
Mem:           3.8Gi       2.1Gi       118Mi        40Mi       1.6Gi       2.9Gi
Swap:          2.0Gi          0B       2.0Gi`
            : `               total        used        free      shared  buff/cache   available
Mem:         4000000     2195000      121000       41000     1683000     3084000
Swap:        2097152           0     2097152`;
    }
    if (host.kind === "cpu" && host.runningVersion !== "2.3.0") {
        return human
            ? `               total        used        free      shared  buff/cache   available
Mem:           3.8Gi       0.9Gi       1.4Gi        20Mi       1.5Gi       2.6Gi
Swap:          2.0Gi          0B       2.0Gi`
            : `               total        used        free      shared  buff/cache   available
Mem:         4000000      940000     1515000       20000     1545000     2720000
Swap:        2097152           0     2097152`;
    }
    if (host.kind === "oom" && host.runningVersion !== "2.3.0") {
        return human
            ? `               total        used        free      shared  buff/cache   available
Mem:           3.8Gi       3.5Gi        40Mi        12Mi       246Mi        90Mi
Swap:          2.0Gi       1.9Gi       100Mi`
            : `               total        used        free      shared  buff/cache   available
Mem:         4000000     3708000       41000       12000      251000       92000
Swap:        2097152     1994000      103152`;
    }
    return human
        ? `               total        used        free      shared  buff/cache   available
Mem:           3.8Gi       0.8Gi       1.6Gi        18Mi       1.4Gi       2.8Gi
Swap:          2.0Gi          0B       2.0Gi`
        : `               total        used        free      shared  buff/cache   available
Mem:         4000000      880000     1640000       18000     1480000     2860000
Swap:        2097152           0     2097152`;
}
function kill(host, args, lang) {
    const targets = positionals(args);
    if (targets.length === 0)
        return "kill: not enough arguments";
    return targets.map((target) => killOne(host, target, lang)).join("\n");
}
function killOne(host, target, lang) {
    const name = procName(host, target);
    if (!name)
        return `kill: (${target}): No such process`;
    if (name === "init")
        return "kill: (1): Operation not permitted";
    if (name === "pg_dump") {
        host.backupRunning = false;
        return tr(lang, "pg_dump остановлен.", "pg_dump stopped.");
    }
    if (name === "api")
        return restartApi(host, lang);
    if (host.kind === "disk" && host.backupRunning) {
        return tr(lang, "postgres перезапустился и снова в D: он читает данные для pg_dump.", "postgres restarted and is in D again: it is reading data for pg_dump.");
    }
    return tr(lang, "postgres перезапустился.", "postgres restarted.");
}
function procName(host, target) {
    const disk = { "441": "api", api: "api", "188": "postgres", postgres: "postgres", "1": "init", systemd: "init" };
    if (host.backupRunning) {
        disk["812"] = "pg_dump";
        disk.pg_dump = "pg_dump";
    }
    const cpu = { "550": "api", api: "api", "188": "postgres", postgres: "postgres", "1": "init", systemd: "init" };
    return (host.kind === "disk" || host.kind === "full" ? disk : cpu)[target];
}
function restartApi(host, lang) {
    host.apiBounced = true;
    if (host.kind === "cpu" || host.kind === "oom")
        host.runningVersion = host.linkVersion;
    if (host.kind === "full") {
        return tr(lang, "Служба перезапущена. /var по-прежнему заполнен: access.log.1 на месте.", "The service restarted. /var is still full: access.log.1 is still there.");
    }
    if (host.kind === "disk" && host.backupRunning) {
        return tr(lang, "api перезапустился, pid 441. Состояние снова D: pg_dump всё ещё пишет на диск.", "api restarted, pid 441. State is D again: pg_dump is still writing to disk.");
    }
    if (host.kind === "oom" && host.runningVersion !== "2.3.0") {
        return tr(lang, `api перезапустился, pid 550, версия ${host.runningVersion}. Память снова кончается.`, `api restarted, pid 550, version ${host.runningVersion}. Memory runs out again.`);
    }
    if (host.kind === "cpu" && host.runningVersion !== "2.3.0") {
        return tr(lang, `api перезапустился, pid 550, версия ${host.runningVersion}. Оба ядра снова заняты.`, `api restarted, pid 550, version ${host.runningVersion}. Both cores are busy again.`);
    }
    const pid = host.kind === "disk" ? 441 : 550;
    return tr(lang, `api перезапустился, pid ${pid}, версия ${host.runningVersion}.`, `api restarted, pid ${pid}, version ${host.runningVersion}.`);
}
function systemctl(host, args, lang) {
    const action = args[0] ?? "";
    const unit = (args[1] ?? "").replace(/\.service$/, "");
    if (action === "status")
        return status(host, unit, lang);
    if (action === "restart" && unit === "api")
        return restartApi(host, lang);
    if (action === "restart" && (unit === "postgresql" || unit === "postgres"))
        return restartApi(host, lang);
    if (action === "stop" && (unit === "backup" || unit === "pg_dump")) {
        if (host.kind !== "disk" || !host.backupRunning)
            return tr(lang, "backup на этой машине не запущен.", "backup is not running on this machine.");
        host.backupRunning = false;
        return tr(lang, "backup остановлен, pg_dump завершился.", "backup stopped, pg_dump exited.");
    }
    if (action === "stop" && unit === "api") {
        return tr(lang, "Останавливать api значит закрыть магазин. Checkout отвечает, только медленно.", "Stopping api closes the shop. Checkout is answering, only slowly.");
    }
    if (!action || !unit)
        return "systemctl: expected status|restart|stop and a unit";
    return `systemctl: unit ${unit} not found`;
}
function status(host, unit, lang) {
    if (unit === "api") {
        const pid = host.kind === "disk" || host.kind === "full" ? 441 : 550;
        return `● api.service - shop api\n     Active: active (running)\n     Main PID: ${pid}\n     Version: ${host.runningVersion}`;
    }
    if (unit === "backup" || unit === "pg_dump") {
        if (host.kind === "disk" && host.backupRunning) {
            return "● backup.service - nightly dump\n     Active: active (running)\n     Main PID: 812\n     Command: pg_dump";
        }
        return tr(lang, "backup на этой машине не запущен.", "backup is not running on this machine.");
    }
    return `systemctl: unit ${unit || "?"} not found`;
}
function link(host, args, lang) {
    const paths = positionals(args);
    if (paths.length < 2)
        return "ln: missing file operand";
    const [source, dest] = paths;
    if (dest !== "/opt/api/current")
        return tr(lang, "ln: ссылка, которую читает api при старте, — /opt/api/current", "ln: the link api reads at startup is /opt/api/current");
    const version = source.match(/2\.3\.[01]$/)?.[0];
    if (!version)
        return `ln: failed to access '${source}': No such file or directory`;
    if (host.kind === "disk" || host.kind === "full") {
        return version === "2.3.0"
            ? tr(lang, "ссылка /opt/api/current уже указывает на 2.3.0. Версия не менялась.", "the link /opt/api/current already points at 2.3.0. The version did not change.")
            : "ln: failed to access '/opt/api/2.3.1': No such file or directory";
    }
    host.linkVersion = version;
    host.files["/opt/api/current/VERSION"] = `${version}\n`;
    return "";
}
function readlink(host, args) {
    const path = expandPath([...args].reverse().find((arg) => !arg.startsWith("-")) ?? "");
    if (path === "/opt/api/current")
        return `/opt/api/${host.linkVersion}`;
    return `readlink: ${path || "missing operand"}: No such file or directory`;
}
function curl(host, args) {
    const target = args.find((arg) => !arg.startsWith("-")) ?? "";
    if (!/checkout|127\.0\.0\.1|localhost/.test(target)) {
        return "curl: (7) Failed to connect";
    }
    const time = host.kind === "disk"
        ? host.backupRunning ? "2.40" : "0.08"
        : host.kind === "full"
            ? host.logPresent ? "2.20" : "0.09"
            : host.kind === "oom"
                ? host.runningVersion === "2.3.0" ? "0.12" : "2.10"
                : host.runningVersion === "2.3.0" ? "0.11" : "1.70";
    return `HTTP/1.1 200 OK\ntime_total: ${time}\ncheckout`;
}
function cat(host, args) {
    if (args.length === 0)
        return "cat: missing operand";
    return args.map((arg) => {
        const path = expandPath(arg);
        if (path === "/proc/loadavg") {
            const triple = load(host).replace(/,/g, "");
            return `${triple} 1/180 441`;
        }
        if (path === PG_LOG)
            host.sawLog = true;
        const text = host.files[path];
        if (text === undefined)
            return `cat: ${arg}: No such file or directory`;
        return text.replace(/\n$/, "");
    }).join("\n");
}
function ls(host, args) {
    const path = expandPath([...args].reverse().find((arg) => !arg.startsWith("-")) ?? "/root");
    if (path === "/root") {
        const names = Object.keys(host.files)
            .filter((file) => file.startsWith("/root/"))
            .map((file) => file.slice("/root/".length));
        return names.join("  ");
    }
    if (path === "/var/log" || path === "/var/log/api" || path === "/var/log/postgresql") {
        host.sawDu = true;
        if (path === "/var/log/postgresql")
            return "4.0K postgresql.log";
        if (path === "/var/log") {
            const api = host.logPresent ? "3.6G" : "12M";
            return `${api}  api\n4.0K postgresql`;
        }
        return host.logPresent ? "12M   access.log\n3.6G  access.log.1" : "12M   access.log";
    }
    if (path === "/opt/api") {
        const versions = host.kind === "disk" ? "2.3.0" : "2.3.0  2.3.1";
        if (args.some((arg) => arg.startsWith("-l")))
            return `${versions}\ncurrent -> ${host.linkVersion}`;
        return `${versions}  current`;
    }
    if (path === "/opt/api/current" || path === `/opt/api/${host.linkVersion}`)
        return "VERSION  api";
    if (path === "/opt/api/2.3.0" || (host.kind === "cpu" && path === "/opt/api/2.3.1"))
        return "VERSION  api";
    if (host.files[path] !== undefined)
        return path.split("/").pop() ?? path;
    return `ls: cannot access '${path}': No such file or directory`;
}
function df(host) {
    const full = host.kind === "full" && host.logPresent;
    const varRow = full ? "/dev/vdb1        20G   20G     0 100% /var" : "/dev/vdb1        20G  8.1G   11G  43% /var";
    return `Filesystem      Size  Used Avail Use% Mounted on
/dev/vda1        30G  8.2G   21G  29% /
${varRow}`;
}
function du(host, args) {
    const path = expandPath([...args].reverse().find((arg) => !arg.startsWith("-")) ?? "/var");
    const api = host.logPresent ? "3.6G" : "12M";
    const aboutLogs = path === "/" || path === "/var" || path.startsWith("/var/log");
    if (aboutLogs)
        host.sawDu = true;
    if (path === "/var/log/api" || path === ACCESS_LOG)
        return `${api}\t${path}`;
    if (path === "/var/log/postgresql" || path === PG_LOG)
        return `12M\t${path}`;
    if (path === "/var" || path === "/var/log" || path === "/") {
        return `${api}\t/var/log/api\n12M\t/var/log/postgresql`;
    }
    return `4.0K\t${path}`;
}
function rm(host, args, lang) {
    const path = expandPath(positionals(args)[0] ?? "");
    if (!path)
        return "rm: missing operand";
    if (host.kind === "full" && (path === ACCESS_LOG || path.endsWith("/access.log.1"))) {
        if (!host.logPresent)
            return `rm: cannot remove '${path}': No such file or directory`;
        host.logPresent = false;
        delete host.files[path];
        return tr(lang, "access.log.1 удалён, на /var снова есть место.", "access.log.1 removed, /var has free space again.");
    }
    return `rm: cannot remove '${path || "missing operand"}': No such file or directory`;
}
function dmesg(host) {
    if (host.kind === "oom" && host.runningVersion !== "2.3.0") {
        return "[81204.118220] Out of memory: Killed process 550 (api) total-vm:4120332kB, anon-rss:3481664kB, file-rss:0kB, shmem-rss:0kB";
    }
    return "dmesg: no oom-kill in the ring buffer";
}
function positionals(args) {
    const out = [];
    for (let i = 0; i < args.length; i++) {
        const arg = args[i];
        if (arg === "--") {
            out.push(...args.slice(i + 1));
            break;
        }
        if (arg.startsWith("-") && arg !== "-")
            continue;
        out.push(arg);
    }
    return out;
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
        if (!match) {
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
