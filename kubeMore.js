import { tr } from "./lang.js";
const CAUSE = "/root/cause.txt";
const BANK = "https://bank.example";
export function isMore(kind) {
    return kind === "pay" || kind === "split" || kind === "volume" || kind === "lookup" || kind === "node";
}
export function isMoreCluster(cluster) {
    return isMore(cluster.kind);
}
export function createMore(kind) {
    if (kind === "pay") {
        return base(kind, [
            pod("checkout-6d4f8c7b-k2p9q", "checkout", "shop/checkout:2.3.0", "worker-1", "10.0.1.12"),
            pod("payments-5b7c9d8e-m4n8s", "payments", "shop/payments:1.2.0", "worker-2", "10.0.2.15", { status: "CrashLoopBackOff", ready: false, restarts: 6 }),
        ]);
    }
    if (kind === "split") {
        return base(kind, [
            pod("checkout-7c9d8f9b-old1", "checkout", "shop/checkout:2.3.0", "worker-1", "10.0.1.12"),
            pod("checkout-8a1b2c3d-new1", "checkout", "shop/checkout:2.4.0", "worker-2", "10.0.1.44", { ready: false }),
        ], { probePath: "/healthz" });
    }
    if (kind === "volume") {
        return base(kind, [
            pod("checkout-6d4f8c7b-k2p9q", "checkout", "shop/checkout:2.3.0", "worker-1", "10.0.1.12", { ready: false, restarts: 4 }),
        ], { logKept: true });
    }
    if (kind === "lookup") {
        return base(kind, [
            pod("checkout-6d4f8c7b-k2p9q", "checkout", "shop/checkout:2.3.0", "worker-1", "10.0.1.12"),
            pod("payments-5b7c9d8e-m4n8s", "payments", "shop/payments:1.2.0", "worker-2", "10.0.2.15"),
            pod("coredns-6d4f8c7b-dns1", "coredns", "coredns:broken", "worker-1", "10.0.3.10", { status: "CrashLoopBackOff", ready: false, restarts: 8 }),
        ], { dnsUp: false, bankUrl: BANK });
    }
    return base(kind, [
        pod("checkout-6d4f8c7b-k2p9q", "checkout", "shop/checkout:2.3.0", "worker-1", "10.0.1.12"),
        pod("checkout-6d4f8c7b-m4n8s", "checkout", "shop/checkout:2.3.0", "worker-2", "10.0.1.18"),
    ], { worker2Ready: false, bankUrl: BANK });
}
export function goalsMore(cluster, lang = "ru") {
    const text = (cluster.files[CAUSE] ?? "").toLowerCase();
    if (cluster.kind === "pay") {
        const named = /payment|bank|config|оплат|банк/.test(text);
        const looked = cluster.saw.payLog && cluster.saw.config;
        const fixed = cluster.bankUrl === BANK && cluster.pods.some((item) => item.app === "payments" && item.status === "Running");
        return [
            {
                id: "cause",
                title: tr(lang, "В ~/cause.txt записано, что ломается оплата: payments, bank или config.", "~/cause.txt says payment is broken: payments, bank, or config."),
                done: named && looked,
                note: named && !looked
                    ? tr(lang, "Сначала лог payments и ConfigMap. Потом файл.", "Read the payments log and the ConfigMap first. Then the file.")
                    : !named && cluster.saw.shopOk
                        ? tr(lang, "Витрина checkout отвечает. Ломается оплата.", "The checkout page answers. Payment is the part that breaks.")
                        : undefined,
            },
            {
                id: "fix",
                title: tr(lang, "Оплата снова отвечает.", "Payment answers again."),
                done: fixed && cluster.saw.payOk,
                note: fixed && !cluster.saw.payOk
                    ? tr(lang, "Адрес банка записан. Проверьте оплату: curl http://10.43.12.8/pay", "The bank address is written. Check payment: curl http://10.43.12.8/pay")
                    : !fixed
                        ? tr(lang, "В ConfigMap payments ключ BANK_URL пустой.", "ConfigMap payments has an empty BANK_URL.")
                        : undefined,
            },
        ];
    }
    if (cluster.kind === "split") {
        const named = /probe|readiness|healthz|ready|проб/.test(text);
        const looked = cluster.saw.both && cluster.saw.newLog;
        const pods = cluster.pods.filter((item) => item.app === "checkout");
        const fixed = pods.length > 0 && pods.every((item) => item.image === "shop/checkout:2.4.0" && item.ready);
        return [
            {
                id: "cause",
                title: tr(lang, "В ~/cause.txt записано, что новая сборка не проходит пробу.", "~/cause.txt says the new build fails its probe."),
                done: named && looked,
                note: !looked
                    ? tr(lang, "Сначала оба образа и лог нового пода.", "Look at both images and the new pod's log first.")
                    : undefined,
            },
            {
                id: "fix",
                title: tr(lang, "Все поды checkout на 2.4.0 и Ready.", "Every checkout pod is on 2.4.0 and Ready."),
                done: fixed,
                note: !fixed && cluster.probePath !== "/ready"
                    ? tr(lang, "Старые поды ещё отвечают. Новые ждут пробу /ready.", "The old pods still answer. The new ones are waiting for the /ready probe.")
                    : undefined,
            },
        ];
    }
    if (cluster.kind === "volume") {
        const named = /volume|pod|том|лог/.test(text);
        const looked = cluster.saw.podDf && cluster.saw.nodeDf;
        const fixed = !cluster.logKept && cluster.pods.some((item) => item.app === "checkout" && item.ready);
        return [
            {
                id: "cause",
                title: tr(lang, "В ~/cause.txt записано, что забит том пода.", "~/cause.txt says the pod volume is full."),
                done: named && looked,
                note: !looked
                    ? tr(lang, "Сначала df внутри пода и диск узла.", "Check df inside the pod and the node disk first.")
                    : undefined,
            },
            {
                id: "fix",
                title: tr(lang, "Том пода больше не полный, checkout снова Ready.", "The pod volume is no longer full, and checkout is Ready again."),
                done: fixed,
                note: cluster.logKept
                    ? tr(lang, "Файл old.log всё ещё лежит в томе. Удаление пода поднимает тот же том.", "old.log is still in the volume. Deleting the pod brings the same volume back.")
                    : undefined,
            },
        ];
    }
    if (cluster.kind === "lookup") {
        const named = /\bdns\b|coredns|имя/.test(text);
        const looked = cluster.saw.nameFail && cluster.saw.ipOk;
        const fixed = cluster.dnsUp && cluster.saw.nameOk;
        return [
            {
                id: "cause",
                title: tr(lang, "В ~/cause.txt записано, что внутри кластера не находятся имена.", "~/cause.txt says names inside the cluster do not resolve."),
                done: named && looked,
                note: !looked
                    ? tr(lang, "Сначала имя payments.shop и адрес пода payments.", "Try the name payments.shop and the payments pod address first.")
                    : undefined,
            },
            {
                id: "fix",
                title: tr(lang, "checkout снова ходит к payments по имени.", "checkout reaches payments by name again."),
                done: fixed,
                note: !cluster.dnsUp
                    ? tr(lang, "Под coredns в kube-system не Running.", "The coredns pod in kube-system is not Running.")
                    : !cluster.saw.nameOk
                        ? tr(lang, "Имена снова находятся. Проверьте curl http://payments.shop/", "Names resolve again. Check curl http://payments.shop/")
                        : undefined,
            },
        ];
    }
    const named = /worker-2|node|узел/.test(text);
    const looked = cluster.saw.nodes;
    const stuck = cluster.pods.some((item) => item.app === "checkout" && item.node === "worker-2");
    const fixed = !stuck && cluster.saw.shopOk;
    return [
        {
            id: "cause",
            title: tr(lang, "В ~/cause.txt записан узел, который не отвечает.", "~/cause.txt names the node that does not answer."),
            done: named && looked,
            note: !looked ? tr(lang, "Сначала kubectl get nodes.", "Run kubectl get nodes first.") : undefined,
        },
        {
            id: "fix",
            title: tr(lang, "На мёртвом узле больше нет подов checkout, сайт отвечает.", "The dead node has no checkout pods left, and the site answers."),
            done: fixed,
            note: stuck
                ? tr(lang, "Под на worker-2 ещё числится Running. Узел при этом NotReady.", "The pod on worker-2 is still listed as Running. The node is NotReady.")
                : !cluster.saw.shopOk
                    ? tr(lang, "Поды ушли с worker-2. Проверьте curl http://10.43.12.8/", "The pods left worker-2. Check curl http://10.43.12.8/")
                    : undefined,
        },
    ];
}
export function runMore(cluster, line, lang = "ru") {
    const next = clone(cluster);
    const trimmed = line.trim();
    if (!trimmed)
        return { cluster: next, output: "" };
    const tokens = splitArgs(trimmed);
    const redirAt = tokens.findIndex((token) => token === ">" || token === ">>");
    const redir = redirAt >= 0 ? { path: expandPath(tokens[redirAt + 1] ?? "") } : undefined;
    const args = redirAt >= 0 ? tokens.slice(0, redirAt) : tokens;
    if (redir && !redir.path)
        return { cluster, output: "bash: syntax error near unexpected token `newline'" };
    const cmd = args[0] ?? "";
    let output = "";
    if (cmd === "echo") {
        const text = `${args.slice(1).join(" ")}\n`;
        if (redir)
            next.files[redir.path] = text;
        else
            output = text;
    }
    else if (cmd === "cat")
        output = cat(next, args.slice(1));
    else if (cmd === "kubectl")
        output = kubectl(next, args.slice(1), lang);
    else if (cmd === "curl")
        output = curl(next, args.slice(1));
    else
        output = `bash: ${cmd}: command not found`;
    return { cluster: next, output: output.replace(/\s+$/, "") };
}
function kubectl(cluster, raw, lang) {
    const ns = namespace(raw);
    const args = ns.args;
    const sub = args[0] ?? "";
    if (cluster.kind === "lookup" && ns.name === "kube-system") {
        if (sub === "get")
            return dnsPods(cluster);
        if (sub === "logs") {
            cluster.saw.dnsLog = true;
            return cluster.dnsUp ? "coredns is running" : "plugin/loop: broken image coredns:broken";
        }
        if (sub === "set" && args[1] === "image") {
            const image = args.find((arg) => arg.startsWith("coredns="))?.slice("coredns=".length);
            if (image !== "coredns:1.11.3")
                return "error: kubectl set image deployment/coredns coredns=coredns:1.11.3 -n kube-system";
            cluster.dnsUp = true;
            for (const item of cluster.pods) {
                if (item.app === "coredns") {
                    item.image = image;
                    item.status = "Running";
                    item.ready = true;
                    item.restarts = 0;
                }
            }
            return "deployment.apps/coredns image updated";
        }
        if (sub === "delete")
            return "error: deleting the coredns pod brings the same broken image back";
    }
    if (ns.name && ns.name !== "shop" && ns.name !== "default")
        return `No resources found in ${ns.name} namespace.`;
    if (sub === "get")
        return get(cluster, args.slice(1));
    if (sub === "describe")
        return describe(cluster, args.slice(1));
    if (sub === "logs")
        return logs(cluster, args.slice(1));
    if (sub === "patch")
        return patch(cluster, args.slice(1));
    if (sub === "exec")
        return exec(cluster, args.slice(1), lang);
    if (sub === "delete")
        return remove(cluster, args.slice(1));
    if (sub === "rollout" && args[1] === "status") {
        if (cluster.kind !== "split")
            return "deployment \"checkout\" successfully rolled out";
        const waiting = cluster.pods.some((item) => item.image === "shop/checkout:2.4.0" && !item.ready);
        return waiting
            ? "Waiting for deployment \"checkout\" rollout to finish: 1 of 2 updated replicas are available..."
            : "deployment \"checkout\" successfully rolled out";
    }
    if (sub === "apply")
        return tr(lang, "В этой заявке объект меняют командой из списка.", "In this incident the object is changed with a command from the list.");
    return `error: unknown command "${sub}" for "kubectl"`;
}
function get(cluster, args) {
    const head = args.find((arg) => !arg.startsWith("-"));
    if (head === "nodes" || head === "node" || head === "no") {
        cluster.saw.nodes = true;
        const second = cluster.kind === "node" && !cluster.worker2Ready ? "NotReady" : "Ready";
        return table(["NAME", "STATUS", "ROLES", "AGE", "VERSION"], [
            ["worker-1", "Ready", "<none>", "40d", "v1.31.2"],
            ["worker-2", second, "<none>", "40d", "v1.31.2"],
        ]);
    }
    if (head === "configmap" || head === "configmaps" || head === "cm") {
        cluster.saw.config = true;
        return [
            "apiVersion: v1",
            "kind: ConfigMap",
            "metadata:",
            "  name: payments",
            "  namespace: shop",
            "data:",
            `  BANK_URL: \"${cluster.bankUrl}\"`,
        ].join("\n");
    }
    if (head === "deploy" || head === "deployment" || head === "deployments") {
        if (cluster.kind === "split") {
            const ready = cluster.pods.filter((item) => item.app === "checkout" && item.ready).length;
            return table(["NAME", "READY", "UP-TO-DATE", "AVAILABLE", "AGE"], [["checkout", `${ready}/2`, "1", String(ready), "12m"]]);
        }
        return table(["NAME", "READY", "UP-TO-DATE", "AVAILABLE", "AGE"], clusterPods(cluster).map((item) => [item.app, item.ready ? "1/1" : "0/1", "1", item.ready ? "1" : "0", item.age]));
    }
    if (head === "svc" || head === "service" || head === "services") {
        const rows = [["shop", "ClusterIP", "10.43.12.8", "<none>", "80/TCP", "20m"]];
        if (cluster.kind === "pay" || cluster.kind === "lookup")
            rows.push(["payments", "ClusterIP", "10.43.12.9", "<none>", "80/TCP", "20m"]);
        return table(["NAME", "TYPE", "CLUSTER-IP", "EXTERNAL-IP", "PORT(S)", "AGE"], rows);
    }
    const pods = cluster.kind === "lookup" ? cluster.pods.filter((item) => item.app !== "coredns") : cluster.pods;
    if (cluster.kind === "split") {
        if (new Set(pods.map((item) => item.image)).size > 1)
            cluster.saw.both = true;
        return table(["NAME", "READY", "STATUS", "IMAGE", "AGE"], pods.map((item) => [item.name, item.ready ? "1/1" : "0/1", item.status, item.image, item.age]));
    }
    const wide = args.join(" ").includes("wide");
    return podTable(pods, wide);
}
function describe(cluster, args) {
    const head = args.find((arg) => !arg.startsWith("-"));
    if (head === "nodes" || head === "node" || head === "no") {
        cluster.saw.nodeDf = true;
        cluster.saw.nodes = true;
        const disk = cluster.kind === "volume" ? "DiskPressure:   False\n  node disk has free space" : "Ready";
        const second = cluster.kind === "node" && !cluster.worker2Ready ? "NotReady" : "Ready";
        return `Name: worker-1\nStatus: Ready\n${disk}\n\nName: worker-2\nStatus: ${second}`;
    }
    if (head === "configmap" || head === "cm")
        return get(cluster, ["configmap"]);
    const name = args.find((arg) => !arg.startsWith("-") && arg !== "pod" && arg !== "pods" && arg !== "po");
    const item = cluster.pods.find((pod) => pod.name === name || (name ? pod.name.startsWith(name) : false));
    if (!item)
        return `Error from server (NotFound): pods "${name ?? ""}" not found`;
    if (item.image.includes("2.4.0"))
        cluster.saw.newLog = true;
    return [
        `Name:         ${item.name}`,
        "Namespace:    shop",
        `Node:         ${item.node}`,
        `Status:       ${item.status}`,
        `IP:           ${item.ip}`,
        `Image:        ${item.image}`,
        `Ready:        ${item.ready ? "True" : "False"}`,
        item.ready ? "State:        Running" : item.status === "CrashLoopBackOff" ? "State:        Waiting\n  Reason:     CrashLoopBackOff" : "State:        Running\nReady:        False",
        cluster.kind === "split" && item.image.includes("2.4.0") ? `Readiness:    http-get http://:8080${cluster.probePath}` : "",
        cluster.kind === "volume" && cluster.logKept ? "Warning  Evicted  kubelet  no space left on device" : "",
    ].filter(Boolean).join("\n");
}
function logs(cluster, args) {
    const name = args.find((arg) => !arg.startsWith("-"));
    const item = cluster.pods.find((pod) => pod.name === name || (name ? pod.name.startsWith(name) || pod.app === name : false));
    if (!item)
        return "error: pods not found";
    if (cluster.kind === "pay" && item.app === "checkout") {
        cluster.saw.shopOk = true;
        return "checkout page ok\npay failed: payments unavailable";
    }
    if (cluster.kind === "pay" && item.app === "payments") {
        cluster.saw.payLog = true;
        return cluster.bankUrl ? "listening\nbank https://bank.example" : "fatal: BANK_URL is empty";
    }
    if (cluster.kind === "split" && item.image.includes("2.4.0")) {
        cluster.saw.newLog = true;
        return "listening on :8080\nready at /ready\nGET /healthz 404";
    }
    if (cluster.kind === "volume")
        return cluster.logKept ? "fatal: write /data/orders: no space left on device" : "listening on :8080\ncheckout 2.3.0";
    if (cluster.kind === "lookup" && item.app === "checkout")
        return cluster.dnsUp ? "payments ok" : "dial tcp: lookup payments.shop: no such host";
    return `listening\n${item.app}`;
}
function patch(cluster, args) {
    const joined = args.join(" ");
    if (cluster.kind === "pay" && joined.includes("configmap")) {
        const match = joined.match(/BANK_URL"\s*:\s*"([^"]+)"/);
        if (!match)
            return "error: patch should set data.BANK_URL";
        cluster.bankUrl = match[1];
        if (cluster.bankUrl === BANK) {
            for (const item of cluster.pods) {
                if (item.app === "payments") {
                    item.status = "Running";
                    item.ready = true;
                    item.restarts = 0;
                }
            }
        }
        return "configmap/payments patched";
    }
    if (cluster.kind === "split" && joined.includes("deploy")) {
        if (!joined.includes("/ready"))
            return "error: this patch changes the readiness probe path to /ready";
        cluster.probePath = "/ready";
        cluster.pods = [
            pod("checkout-8a1b2c3d-new2", "checkout", "shop/checkout:2.4.0", "worker-1", "10.0.1.51"),
            pod("checkout-8a1b2c3d-new3", "checkout", "shop/checkout:2.4.0", "worker-2", "10.0.1.52"),
        ];
        return "deployment.apps/checkout patched";
    }
    return "error: kubectl patch configmap/payments or deployment/checkout";
}
function exec(cluster, args, lang) {
    if (cluster.kind !== "volume") {
        return tr(lang, "В этой заявке внутрь контейнера не заходят.", "This incident does not enter the container.");
    }
    const joined = args.join(" ");
    if (joined.includes("df")) {
        cluster.saw.podDf = true;
        const used = cluster.logKept ? "100%" : "12%";
        return `Filesystem      Size  Used Avail Use% Mounted on\n/dev/pod-volume 1.0G  ${cluster.logKept ? "1.0G" : "120M"}  ${cluster.logKept ? "0" : "900M"} ${used} /var/log`;
    }
    if (joined.includes("ls")) {
        return cluster.logKept ? "-rw-r--r-- 1 root root 900M old.log" : "";
    }
    if (joined.includes("rm") && joined.includes("old.log")) {
        cluster.logKept = false;
        for (const item of cluster.pods) {
            if (item.app === "checkout") {
                item.ready = true;
                item.restarts = 0;
            }
        }
        return "";
    }
    return "error: kubectl exec deploy/checkout -- df -h /var/log";
}
function remove(cluster, args) {
    const name = args.find((arg) => !arg.startsWith("-") && arg !== "pod" && arg !== "pods");
    const item = cluster.pods.find((pod) => pod.name === name);
    if (!item)
        return `Error from server (NotFound): pods "${name ?? ""}" not found`;
    if (item.app === "coredns")
        return "error: deleting the coredns pod brings the same broken image back";
    if (cluster.kind === "volume") {
        item.restarts += 1;
        item.ready = !cluster.logKept;
        return `pod "${item.name}" deleted\npod "${item.name}" started again on the same volume`;
    }
    if (cluster.kind === "node" && item.node === "worker-2") {
        cluster.pods = cluster.pods.filter((pod) => pod.name !== item.name);
        cluster.pods.push(pod("checkout-6d4f8c7b-new2", "checkout", "shop/checkout:2.3.0", "worker-1", "10.0.1.61"));
        return `pod "${item.name}" deleted`;
    }
    return `pod "${item.name}" deleted`;
}
function curl(cluster, args) {
    const target = args.find((arg) => !arg.startsWith("-")) ?? "";
    if (cluster.kind === "pay") {
        if (target.includes("/pay")) {
            if (cluster.bankUrl === BANK && cluster.pods.some((item) => item.app === "payments" && item.ready)) {
                cluster.saw.payOk = true;
                return "HTTP/1.1 200 OK\npaid";
            }
            return "HTTP/1.1 502 Bad Gateway\npayments unavailable";
        }
        cluster.saw.shopOk = true;
        return "HTTP/1.1 200 OK\ncheckout";
    }
    if (cluster.kind === "split") {
        if (target.includes("10.0.1.44") && target.includes("healthz"))
            return "HTTP/1.1 404 Not Found\nno such path";
        if (target.includes("10.0.1.44") && target.includes("ready"))
            return "HTTP/1.1 200 OK\nready";
        return "HTTP/1.1 200 OK\ncheckout";
    }
    if (cluster.kind === "volume") {
        if (cluster.logKept)
            return "HTTP/1.1 500 Internal Server Error\nno space left on device";
        return "HTTP/1.1 200 OK\ncheckout";
    }
    if (cluster.kind === "lookup") {
        if (target.includes("10.0.2.15")) {
            cluster.saw.ipOk = true;
            return "HTTP/1.1 200 OK\npayments";
        }
        if (target.includes("payments")) {
            if (!cluster.dnsUp) {
                cluster.saw.nameFail = true;
                return "curl: (6) Could not resolve host: payments.shop";
            }
            cluster.saw.nameOk = true;
            return "HTTP/1.1 200 OK\npayments";
        }
        return "HTTP/1.1 200 OK\ncheckout";
    }
    const dead = cluster.pods.some((item) => item.node === "worker-2");
    if (dead)
        return "curl: (28) Connection timed out after 5000 milliseconds";
    cluster.saw.shopOk = true;
    return "HTTP/1.1 200 OK\ncheckout";
}
function dnsPods(cluster) {
    const item = cluster.pods.find((pod) => pod.app === "coredns");
    return podTable(item ? [item] : [], false);
}
function clusterPods(cluster) {
    return cluster.pods.filter((item) => item.app !== "coredns");
}
function podTable(pods, wide) {
    const headers = ["NAME", "READY", "STATUS", "RESTARTS", "AGE"];
    if (wide)
        headers.push("IP", "NODE");
    return table(headers, pods.map((item) => {
        const row = [item.name, item.ready ? "1/1" : "0/1", item.status, String(item.restarts), item.age];
        if (wide)
            row.push(item.ip, item.node);
        return row;
    }));
}
function base(kind, pods, extra = {}) {
    return {
        kind,
        files: {},
        pods,
        bankUrl: "",
        probePath: "/ready",
        logKept: false,
        dnsUp: true,
        worker2Ready: true,
        saw: {},
        ...extra,
    };
}
function pod(name, app, image, node, ip, extra = {}) {
    return { name, app, image, node, ip, status: "Running", ready: true, restarts: 0, age: "12m", ...extra };
}
function clone(cluster) {
    return { ...cluster, files: { ...cluster.files }, pods: cluster.pods.map((item) => ({ ...item })), saw: { ...cluster.saw } };
}
function namespace(args) {
    const out = [];
    let name = "";
    for (let i = 0; i < args.length; i++) {
        if (args[i] === "-n" || args[i] === "--namespace") {
            name = args[++i] ?? "";
            continue;
        }
        out.push(args[i]);
    }
    return { args: out, name };
}
function table(headers, rows) {
    const widths = headers.map((header, index) => Math.max(header.length, ...rows.map((row) => (row[index] ?? "").length)));
    const line = (row) => row.map((cell, index) => cell.padEnd(widths[index] ?? 0)).join("   ");
    return [line(headers), ...rows.map(line)].join("\n");
}
function cat(cluster, args) {
    if (args.length === 0)
        return "cat: missing operand";
    return args.map((arg) => {
        const text = cluster.files[expandPath(arg)];
        if (text === undefined)
            return `cat: ${arg}: No such file or directory`;
        return text.replace(/\n$/, "");
    }).join("\n");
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
function expandPath(path) {
    if (path === "~")
        return "/root";
    if (path.startsWith("~/"))
        return `/root/${path.slice(2)}`;
    return path;
}
