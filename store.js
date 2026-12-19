import { tr } from "./lang.js";
const CAUSE = "/root/cause.txt";
const SEGMENT = "/root/segment.txt";
export function createStore(kind) {
    return {
        kind,
        files: {},
        sawStatus: false,
        sawRead: false,
        sawGpstate: false,
        sawReport: false,
        sawFsck: false,
        recovered: false,
        queryOk: false,
    };
}
export function runStore(store, line) {
    const next = clone(store);
    const trimmed = line.trim();
    if (!trimmed)
        return { store: next, output: "" };
    const tokens = explodeRedirects(splitArgs(trimmed));
    const redirAt = tokens.findIndex((token) => token === ">" || token === ">>");
    const redir = redirAt >= 0 ? { append: tokens[redirAt] === ">>", path: expandPath(tokens[redirAt + 1] ?? "") } : undefined;
    const args = redirAt >= 0 ? tokens.slice(0, redirAt) : tokens;
    if (redir && !redir.path)
        return { store, output: "bash: syntax error near unexpected token `newline'" };
    const cmd = args[0] ?? "";
    let output = "";
    const writeOut = (text) => {
        if (!redir) {
            output = text;
            return;
        }
        const prev = next.files[redir.path] ?? "";
        next.files[redir.path] = redir.append ? prev + text : text;
    };
    if (cmd === "echo")
        writeOut(`${args.slice(1).join(" ")}\n`);
    else if (cmd === "cat")
        output = cat(next, args.slice(1));
    else if (cmd === "ls")
        output = [next.files[CAUSE] ? "cause.txt" : "", next.files[SEGMENT] ? "segment.txt" : ""].filter(Boolean).join("  ");
    else if (store.kind === "cassandra")
        output = cassandra(next, args);
    else if (store.kind === "greenplum")
        output = greenplum(next, args);
    else if (store.kind === "hadoop")
        output = hadoop(next, args);
    else
        output = hbase(next, args);
    return { store: next, output: output.replace(/\s+$/, "") };
}
export function goalsFor(store, lang = "ru") {
    if (store.kind === "cassandra") {
        const text = (store.files[CAUSE] ?? "").toLowerCase();
        const named = text.includes("cass-3");
        const alive = text.includes("read-ok");
        const done = store.sawStatus && store.sawRead && named && alive;
        let note;
        if (!done && !store.sawStatus)
            note = tr(lang, "Сначала nodetool status. Мёртвую машину видно там.", "Run nodetool status first. The dead machine is listed there.");
        else if (!done && !store.sawRead)
            note = tr(lang, "Прочитайте заказ через cqlsh. Копия на живой машине должна ответить.", "Read the order with cqlsh. The copy on a live machine should answer.");
        else if (!done && !named)
            note = tr(lang, "В ~/cause.txt нет имени мёртвой машины.", "~/cause.txt does not name the dead machine.");
        else if (!done && !alive)
            note = tr(lang, "Чтение прошло. Допишите в файл read-ok.", "The read worked. Add read-ok to the file.");
        return [{ id: "cause", title: tr(lang, "В ~/cause.txt имя мёртвой машины и read-ok.", "~/cause.txt has the dead machine name and read-ok."), done, note }];
    }
    if (store.kind === "greenplum") {
        const segment = (store.files[SEGMENT] ?? "").trim();
        const named = store.sawGpstate && segment === "2";
        let note;
        if (!named && !store.sawGpstate)
            note = tr(lang, "Сначала gpstate. Номер упавшего сегмента видно там.", "Run gpstate first. The down segment number is there.");
        else if (!named && segment === "0")
            note = tr(lang, "Сегмент 0 в строю.", "Segment 0 is up.");
        else if (!named)
            note = tr(lang, "В ~/segment.txt нужен номер сегмента со статусом Down.", "~/segment.txt needs the segment whose status is Down.");
        const fixed = store.queryOk;
        return [
            { id: "segment", title: tr(lang, "В ~/segment.txt номер упавшего сегмента.", "~/segment.txt has the down segment number."), done: named, note },
            {
                id: "query",
                title: tr(lang, "SELECT count(*) FROM orders снова возвращает число.", "SELECT count(*) FROM orders returns a number again."),
                done: fixed,
                note: fixed ? undefined : store.recovered
                    ? tr(lang, "Сегмент поднят. Повторите SELECT count(*) FROM orders.", "The segment is up. Run SELECT count(*) FROM orders again.")
                    : tr(lang, "Сегмент ещё Down, отчёт не собирается.", "The segment is still Down, so the report cannot be built."),
            },
        ];
    }
    if (store.kind === "hadoop") {
        const text = (store.files[CAUSE] ?? "").trim();
        const done = store.sawReport && store.sawFsck && store.sawRead && text === "dn-2";
        let note;
        if (!done && !store.sawReport)
            note = tr(lang, "Сначала hdfs dfsadmin -report. Мёртвый DataNode видно там.", "Run hdfs dfsadmin -report first. The dead DataNode is listed there.");
        else if (!done && !store.sawFsck)
            note = tr(lang, "Проверьте файл: hdfs fsck /data/orders. Там видно, остались ли копии.", "Check the file with hdfs fsck /data/orders. It shows whether copies remain.");
        else if (!done && !store.sawRead)
            note = tr(lang, "Прочитайте файл: hdfs dfs -cat /data/orders.", "Read the file with hdfs dfs -cat /data/orders.");
        else if (!done && text === "dn-1")
            note = tr(lang, "dn-1 жив.", "dn-1 is alive.");
        else if (!done)
            note = tr(lang, "В ~/cause.txt нужно имя мёртвого DataNode.", "~/cause.txt needs the dead DataNode name.");
        return [{ id: "cause", title: tr(lang, "В ~/cause.txt имя мёртвого DataNode.", "~/cause.txt has the dead DataNode name."), done, note }];
    }
    const text = (store.files[CAUSE] ?? "").trim();
    const done = store.sawStatus && store.sawRead && text === "rs-2";
    let note;
    if (!done && !store.sawStatus)
        note = tr(lang, "Сначала hbase status. Мёртвый сервер видно там.", "Run hbase status first. The dead server is listed there.");
    else if (!done && !store.sawRead)
        note = tr(lang, "Прочитайте таблицу: hbase scan orders.", "Read the table with hbase scan orders.");
    else if (!done && text === "rs-1")
        note = tr(lang, "rs-1 жив.", "rs-1 is alive.");
    else if (!done)
        note = tr(lang, "В ~/cause.txt нужно имя мёртвого сервера.", "~/cause.txt needs the dead server name.");
    return [{ id: "cause", title: tr(lang, "В ~/cause.txt имя мёртвого сервера таблицы.", "~/cause.txt has the dead table server name."), done, note }];
}
function cassandra(store, args) {
    const line = args.join(" ");
    if (args[0] === "nodetool" && args[1] === "status") {
        store.sawStatus = true;
        return [
            "Datacenter: dc1",
            "--  Address     Host    Status",
            "UN  10.0.5.11   cass-1  Up",
            "UN  10.0.5.12   cass-2  Up",
            "DN  10.0.5.13   cass-3  Down",
        ].join("\n");
    }
    if (args[0] === "cqlsh" && /select/i.test(line)) {
        store.sawRead = true;
        return " id | item\n----+--------\n  1 | kettle\n\n(1 rows)";
    }
    if (args[0] === "nodetool" || args[0] === "cqlsh")
        return "usage: nodetool status | cqlsh -e \"SELECT id, item FROM shop.orders WHERE id = 1\"";
    return `bash: ${args[0]}: command not found`;
}
function greenplum(store, args) {
    const line = args.join(" ");
    if (args[0] === "gpstate") {
        store.sawGpstate = true;
        const down = store.recovered ? "Up" : "Down";
        return [
            "[INFO] Segment 0: hostname=gp-seg1 status=Up",
            "[INFO] Segment 1: hostname=gp-seg2 status=Up",
            `[INFO] Segment 2: hostname=gp-seg3 status=${down}`,
        ].join("\n");
    }
    if (args[0] === "psql" && /count\s*\(\s*\*\s*\)/i.test(line) && /orders/i.test(line)) {
        store.sawRead = true;
        if (!store.recovered)
            return "ERROR:  FTS detected connection lost during query execution to segment 2";
        store.queryOk = true;
        return " count\n-------\n    42\n(1 row)";
    }
    if (args[0] === "gprecoverseg") {
        store.recovered = true;
        return "[INFO] Segment 2 recovered\n[INFO] Segments are Up";
    }
    if (args[0] === "psql")
        return "psql: use psql -c \"SELECT count(*) FROM orders\"";
    return `bash: ${args[0]}: command not found`;
}
function hadoop(store, args) {
    const line = args.join(" ");
    if (args[0] === "hdfs" && args[1] === "dfsadmin" && args[2] === "-report") {
        store.sawReport = true;
        return [
            "Live datanodes (2):",
            "Name: 10.0.6.11:9866 (dn-1)",
            "Name: 10.0.6.12:9866 (dn-3)",
            "Dead datanodes (1):",
            "Name: 10.0.6.13:9866 (dn-2)",
        ].join("\n");
    }
    if (args[0] === "hdfs" && args[1] === "fsck" && line.includes("/data/orders")) {
        store.sawFsck = true;
        return [
            "/data/orders  1024 bytes, 1 block(s):  OK",
            "Status: HEALTHY",
            " Total blocks (validated): 1",
            " Minimally replicated blocks: 1",
            " Under replicated blocks: 1",
            " Missing replicas: 1",
            " Missing blocks: 0",
        ].join("\n");
    }
    if (args[0] === "hdfs" && args[1] === "dfs" && args[2] === "-cat" && args[3] === "/data/orders") {
        store.sawRead = true;
        return "order 1 kettle";
    }
    if (args[0] === "hdfs")
        return "usage: hdfs dfsadmin -report | hdfs fsck /data/orders | hdfs dfs -cat /data/orders";
    return `bash: ${args[0]}: command not found`;
}
function hbase(store, args) {
    const line = args.join(" ");
    const status = (args[0] === "hbase" && args[1] === "status") || (line.includes("hbase shell") && line.includes("status"));
    const scan = (args[0] === "hbase" && args[1] === "scan" && line.includes("orders")) || (line.includes("hbase shell") && line.includes("scan") && line.includes("orders"));
    if (status) {
        store.sawStatus = true;
        return ["2 live servers", "    rs-1", "    rs-3", "1 dead server", "    rs-2"].join("\n");
    }
    if (scan) {
        store.sawRead = true;
        return "ERROR: NotServingRegionException: Region orders,,1 is not online on rs-2";
    }
    if (args[0] === "hbase" || line.includes("hbase shell"))
        return "usage: hbase status | hbase scan orders";
    return `bash: ${args[0]}: command not found`;
}
function clone(store) {
    return { ...store, files: { ...store.files } };
}
function cat(store, args) {
    if (args.length === 0)
        return "cat: missing operand";
    return args
        .map((arg) => {
        const text = store.files[expandPath(arg)];
        if (text === undefined)
            return `cat: ${arg}: No such file or directory`;
        return text.replace(/\n$/, "");
    })
        .join("\n");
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
