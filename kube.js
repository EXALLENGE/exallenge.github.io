import { tr } from "./lang.js";
import { createMore, goalsMore, isMore, isMoreCluster, runMore } from "./kubeMore.js";
const CAUSE = "/root/cause.txt";
export function createCluster(kind) {
    if (isMore(kind))
        return createMore(kind);
    if (kind === "crash") {
        return {
            kind,
            files: {},
            pods: [
                pod("catalog-0", "catalog", "shop/catalog:no-such", "ImagePullBackOff", { age: "14m" }),
                pod("checkout-7c9d8f9b-k2p9q", "checkout", "shop/checkout:2.3.1", "CrashLoopBackOff", {
                    owner: "checkout",
                    restarts: 5,
                    age: "12m",
                }),
                pod("search-0", "search", "shop/search:1.4", "OOMKilled", { restarts: 3, limit: "32Mi", age: "18m" }),
            ],
            deploys: [deploy("checkout", "shop/checkout:2.3.1", 2, 1, [
                    { rev: 1, image: "shop/checkout:2.3.0" },
                    { rev: 2, image: "shop/checkout:2.3.1" },
                ])],
            services: [svc("checkout")],
            ...blankFlags(),
        };
    }
    if (kind === "endpoints") {
        return {
            kind,
            files: {},
            pods: [
                pod("checkout-7c9d8f9b-k2p9q", "checkout", "shop/checkout:2.3.0", "Running", {
                    owner: "checkout",
                    ip: "10.0.1.12",
                    age: "26m",
                }),
                pod("checkout-7c9d8f9b-m4n8s", "checkout", "shop/checkout:2.3.0", "Running", {
                    owner: "checkout",
                    ip: "10.0.1.18",
                    node: "worker-2",
                    age: "26m",
                }),
            ],
            deploys: [deploy("checkout", "shop/checkout:2.3.0", 1, 2, [
                    { rev: 1, image: "shop/checkout:2.3.0" },
                ])],
            services: [svc("api")],
            ...blankFlags(),
        };
    }
    if (kind === "port") {
        return {
            kind,
            files: {},
            pods: [
                pod("checkout-7c9d8f9b-k2p9q", "checkout", "shop/checkout:2.3.0", "Running", {
                    owner: "checkout",
                    ip: "10.0.1.12",
                    listen: 8081,
                    age: "16m",
                }),
                pod("checkout-7c9d8f9b-m4n8s", "checkout", "shop/checkout:2.3.0", "Running", {
                    owner: "checkout",
                    ip: "10.0.1.18",
                    node: "worker-2",
                    listen: 8081,
                    age: "16m",
                }),
            ],
            deploys: [deploy("checkout", "shop/checkout:2.3.0", 1, 2, [
                    { rev: 1, image: "shop/checkout:2.3.0" },
                ])],
            services: [svc("checkout", 8080)],
            ...blankFlags(),
        };
    }
    if (kind === "pending") {
        return {
            kind,
            files: {},
            pods: [
                pod("checkout-7c9d8f9b-k2p9q", "checkout", "shop/checkout:2.3.0", "Pending", {
                    owner: "checkout",
                    request: "2",
                    age: "9m",
                }),
            ],
            deploys: [{ ...deploy("checkout", "shop/checkout:2.3.0", 1, 1, [
                        { rev: 1, image: "shop/checkout:2.3.0" },
                    ]), cpuRequest: "2" }],
            services: [svc("checkout")],
            ...blankFlags(),
        };
    }
    if (kind === "ready") {
        return {
            kind,
            files: {},
            pods: [
                pod("checkout-7c9d8f9b-k2p9q", "checkout", "shop/checkout:2.3.0", "Running", {
                    owner: "checkout",
                    ip: "10.0.1.12",
                    listen: 8081,
                    ready: false,
                    age: "6m",
                }),
                pod("checkout-7c9d8f9b-m4n8s", "checkout", "shop/checkout:2.3.0", "Running", {
                    owner: "checkout",
                    ip: "10.0.1.18",
                    node: "worker-2",
                    listen: 8081,
                    ready: false,
                    age: "6m",
                }),
            ],
            deploys: [{ ...deploy("checkout", "shop/checkout:2.3.0", 1, 2, [
                        { rev: 1, image: "shop/checkout:2.3.0" },
                    ]), probePath: "/healthz" }],
            services: [svc("checkout", 8081)],
            ...blankFlags(),
        };
    }
    return {
        kind,
        files: {},
        pods: [
            pod("checkout-7c9d8f9b-k2p9q", "checkout", "shop/checkout:2.3.1", "Running", {
                owner: "checkout",
                ip: "10.0.1.21",
                age: "8m",
            }),
            pod("checkout-7c9d8f9b-m4n8s", "checkout", "shop/checkout:2.3.1", "Running", {
                owner: "checkout",
                ip: "10.0.1.22",
                node: "worker-2",
                age: "8m",
            }),
        ],
        deploys: [deploy("checkout", "shop/checkout:2.3.1", 2, 2, [
                { rev: 1, image: "shop/checkout:2.3.0" },
                { rev: 2, image: "shop/checkout:2.3.1" },
            ])],
        services: [svc("checkout")],
        ...blankFlags(),
    };
}
export function goalsFor(cluster, lang = "ru") {
    if (isMoreCluster(cluster))
        return goalsMore(cluster, lang);
    if (cluster.kind === "crash")
        return crashGoals(cluster, lang);
    if (cluster.kind === "endpoints")
        return endpointGoals(cluster, lang);
    if (cluster.kind === "port")
        return portGoals(cluster, lang);
    if (cluster.kind === "pending")
        return pendingGoals(cluster, lang);
    if (cluster.kind === "ready")
        return readyGoals(cluster, lang);
    return rolloutGoals(cluster, lang);
}
export function runKube(cluster, line, lang = "ru") {
    if (isMoreCluster(cluster))
        return runMore(cluster, line, lang);
    const trimmed = line.trim();
    if (!trimmed)
        return { cluster, output: "" };
    if (trimmed.includes("|")) {
        return { cluster, output: tr(lang, "Конвейеры здесь не запускаются. kubectl печатает таблицу целиком.", "Pipes are not run here. kubectl already prints the whole table.") };
    }
    const chain = trimmed.split(/\s*&&\s*/);
    if (chain.length > 1) {
        let current = cluster;
        const outputs = [];
        for (const part of chain) {
            const result = runKube(current, part, lang);
            current = result.cluster;
            if (result.output)
                outputs.push(result.output);
            if (/command not found|error:|No such file|syntax error/.test(result.output))
                break;
        }
        return { cluster: current, output: outputs.join("\n") };
    }
    const tokens = explodeRedirects(splitArgs(trimmed));
    const redirAt = tokens.findIndex((token) => token === ">" || token === ">>");
    const redir = redirAt >= 0
        ? { append: tokens[redirAt] === ">>", path: expandPath(tokens[redirAt + 1] ?? "") }
        : undefined;
    const args = redirAt >= 0 ? tokens.slice(0, redirAt) : tokens;
    const cmd = args[0] ?? "";
    if (redir && !redir.path) {
        return { cluster, output: "bash: syntax error near unexpected token `newline'" };
    }
    const next = clone(cluster);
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
    else if (cmd === "kubectl")
        output = kubectl(next, args.slice(1), lang);
    else if (cmd === "curl")
        output = curl(next, args.slice(1));
    else
        output = `bash: ${cmd}: command not found`;
    return { cluster: next, output: output.replace(/\s+$/, "") };
}
function crashGoals(cluster, lang) {
    const text = cause(cluster);
    const pull = /\bpull\b|imagepull|errimage/.test(text);
    const oom = /\boom\b|памят/.test(text);
    const crash = /\bcrash\b/.test(text);
    let note;
    if (crash && !cluster.sawCheckout) {
        note = tr(lang, "В файле уже ответ, но describe или logs пода checkout ещё не смотрели. Файл можно переписать.", "The file already has the answer, but describe or logs of the checkout pod have not been read yet. The file can be rewritten.");
    }
    else if (!crash && pull) {
        note = tr(lang, "catalog не скачивается: это ImagePullBackOff. checkout образ нашёл, процесс внутри выходит с ошибкой. Смотрите logs.", "catalog is not downloading: that is ImagePullBackOff. checkout found its image, and the process inside exits with an error. Look at logs.");
    }
    else if (!crash && oom) {
        note = tr(lang, "search убит по памяти, лимит 32Mi. У checkout в describe причина не OOMKilled, в логе fatal.", "search was killed for memory, limit 32Mi. checkout's describe reason is not OOMKilled, and the log says fatal.");
    }
    const running = cluster.pods.some((item) => item.app === "checkout" && item.status === "Running");
    return [
        {
            id: "cause",
            title: tr(lang, "Запишите в ~/cause.txt, почему падает checkout: pull, crash или oom.", "Write into ~/cause.txt why checkout is failing: pull, crash, or oom."),
            done: crash && cluster.sawCheckout,
            note,
        },
        {
            id: "fix",
            title: tr(lang, "Под checkout снова Running.", "The checkout pod is Running again."),
            done: running,
            note: !running && cluster.recreatedSame
                ? tr(lang, "Под удалён, контроллер поднял его заново с образом shop/checkout:2.3.1. Образ Deployment не менялся.", "The pod was deleted, and the controller brought it back on shop/checkout:2.3.1. The Deployment image did not change.")
                : undefined,
        },
    ];
}
function endpointGoals(cluster, lang) {
    const text = cause(cluster);
    const selector = /\bselector\b/.test(text);
    const looked = cluster.sawLabels && cluster.sawService;
    let note;
    if (selector && !looked) {
        note = tr(lang, "В файле уже ответ, но describe service и labels подов ещё не смотрели вместе. Файл можно переписать.", "The file already has the answer, but describe service and the pod labels have not been read together yet. The file can be rewritten.");
    }
    else if (!selector && /\b(crash|oom|pull)\b|imagepull|памят/.test(text)) {
        note = tr(lang, "Поды checkout в статусе Running. У сервиса Endpoints: <none>, потому что selector не совпадает с labels.", "The checkout pods are Running. The service Endpoints are <none>, because the selector does not match the labels.");
    }
    const ready = endpoints(cluster, "shop");
    return [
        {
            id: "cause",
            title: tr(lang, "Запишите в ~/cause.txt, из-за чего 502. Здесь это selector.", "Write into ~/cause.txt why the site returns 502. Here that word is selector."),
            done: selector && looked,
            note,
        },
        {
            id: "fix",
            title: tr(lang, "У сервиса shop появился адрес пода.", "Service shop has a pod address."),
            done: ready.length > 0,
        },
    ];
}
function rolloutGoals(cluster, lang) {
    const text = cause(cluster);
    const good = /2\.3\.0/.test(text);
    const bad = /2\.3\.1/.test(text);
    let note;
    if (good && !cluster.sawHistory) {
        note = tr(lang, "В файле уже версия, но ревизию с этим образом ещё не открывали. Файл можно переписать.", "The file already has a version, but the revision with that image has not been opened yet. The file can be rewritten.");
    }
    else if (!good && bad) {
        note = tr(lang, "2.3.1 — это текущая ревизия. history --revision=1 показывает образ, который был до неё.", "2.3.1 is the current revision. history --revision=1 shows the image that came before it.");
    }
    const deploy = cluster.deploys.find((item) => item.name === "checkout");
    const pods = cluster.pods.filter((item) => item.app === "checkout");
    const fixed = deploy?.image === "shop/checkout:2.3.0" && pods.length > 0
        && pods.every((item) => item.status === "Running" && item.image === "shop/checkout:2.3.0");
    let fixNote;
    if (!fixed && cluster.undidWrong) {
        fixNote = tr(lang, "Откат встал на ревизию с образом 2.3.1. Образ 2.3.0 лежит в ревизии 1: kubectl rollout undo deployment/checkout --to-revision=1", "The rollback landed on the revision with image 2.3.1. Image 2.3.0 is in revision 1: kubectl rollout undo deployment/checkout --to-revision=1");
    }
    else if (!fixed && cluster.restartedSame) {
        fixNote = tr(lang, "restart поднял те же поды с образом 2.3.1. undo без номера после restart возвращает эту же ревизию, нужен --to-revision=1.", "restart brought the same pods back on image 2.3.1. undo without a number after a restart returns that same revision; use --to-revision=1.");
    }
    return [
        {
            id: "cause",
            title: tr(lang, "Запишите в ~/cause.txt образ предыдущей ревизии.", "Write the previous revision's image into ~/cause.txt."),
            done: good && cluster.sawHistory,
            note,
        },
        {
            id: "fix",
            title: tr(lang, "Поды checkout работают на этом образе.", "The checkout pods are running that image."),
            done: fixed,
            note: fixNote,
        },
    ];
}
function portGoals(cluster, lang) {
    const text = cause(cluster);
    const named = /target[\s-]?port|\b8080\b/.test(text);
    const listen = /\b8081\b/.test(text);
    const selector = /\bselector\b/.test(text);
    const looked = cluster.sawService && cluster.sawPodPort;
    let note;
    if (named && !looked) {
        note = tr(lang, "В файле уже ответ, но describe service и порт пода ещё не смотрели вместе. Файл можно переписать.", "The file already has the answer, but describe service and the pod port have not been read together yet. The file can be rewritten.");
    }
    else if (!named && listen) {
        note = tr(lang, "8081 — порт, который слушает под. Сервис всё ещё шлёт на targetPort 8080.", "8081 is the port the pod listens on. The service still sends to targetPort 8080.");
    }
    else if (!named && selector) {
        note = tr(lang, "Selector уже app=checkout, и Endpoints заполнены. В строке Endpoints порт 8080, под слушает 8081.", "The selector is already app=checkout, and Endpoints are filled. The Endpoints line says port 8080, and the pod listens on 8081.");
    }
    const shop = cluster.services.find((item) => item.name === "shop");
    const fixed = shop?.targetPort === 8081 && endpoints(cluster, "shop").length > 0;
    return [
        {
            id: "cause",
            title: tr(lang, "Запишите в ~/cause.txt порт, на который сервис шлёт запрос. Здесь это 8080.", "Write into ~/cause.txt the port the service sends to. Here that port is 8080."),
            done: named && looked,
            note,
        },
        {
            id: "fix",
            title: tr(lang, "Запрос на ClusterIP сервиса shop отвечает 200.", "A request to service shop's ClusterIP answers 200."),
            done: fixed,
            note: !fixed && shop && shop.targetPort !== 8080 && shop.targetPort !== 8081
                ? tr(lang, "Под слушает 8081. targetPort сервиса должен совпасть с этим портом.", "The pod listens on 8081. The service targetPort has to match that port.")
                : undefined,
        },
    ];
}
function pendingGoals(cluster, lang) {
    const text = cause(cluster);
    const pending = /\bpending\b/.test(text);
    const other = /\b(crash|oom|pull|selector)\b|imagepull|памят/.test(text);
    const cpu = /\bcpu\b/.test(text);
    let note;
    if (pending && !cluster.sawCheckout) {
        note = tr(lang, "В файле уже ответ, но describe пода ещё не смотрели. Файл можно переписать.", "The file already has the answer, but describe of the pod has not been read yet. The file can be rewritten.");
    }
    else if (!pending && other) {
        note = tr(lang, "Образ скачан, процесс не стартовал. В Events причина FailedScheduling, статус Pending.", "The image was pulled, and the process has not started. The Events reason is FailedScheduling, and the status is Pending.");
    }
    else if (!pending && cpu) {
        note = tr(lang, "Ресурс в событии — cpu. В файл записывают статус: pending.", "The resource in the event is cpu. The file gets the status: pending.");
    }
    const running = cluster.pods.some((item) => item.app === "checkout" && item.status === "Running");
    const request = cluster.deploys.find((item) => item.name === "checkout")?.cpuRequest;
    let fixNote;
    if (!running && cluster.recreatedSame) {
        fixNote = tr(lang, "Под удалён и снова Pending: запрос cpu: 2 на узле не помещается.", "The pod was deleted and is Pending again: a cpu request of 2 does not fit on a node.");
    }
    else if (!running && request && request !== "2") {
        fixNote = tr(lang, "На каждом узле свободно около 100m. Запрос больше этого снова оставляет под Pending.", "Each node has about 100m free. A larger request leaves the pod Pending again.");
    }
    return [
        {
            id: "cause",
            title: tr(lang, "Запишите в ~/cause.txt, почему под не Running. Здесь это pending.", "Write into ~/cause.txt why the pod is not Running. Here that word is pending."),
            done: pending && cluster.sawCheckout,
            note,
        },
        {
            id: "fix",
            title: tr(lang, "Под checkout стал Running.", "The checkout pod became Running."),
            done: running,
            note: fixNote,
        },
    ];
}
function readyGoals(cluster, lang) {
    const text = cause(cluster);
    const named = /readiness|\bprobe\b|healthz/.test(text);
    const selector = /\bselector\b/.test(text);
    let note;
    if (named && !cluster.sawCheckout) {
        note = tr(lang, "В файле уже ответ, но describe пода ещё не смотрели. Файл можно переписать.", "The file already has the answer, but describe of the pod has not been read yet. The file can be rewritten.");
    }
    else if (!named && selector) {
        note = tr(lang, "Selector уже app=checkout. Endpoints пустые, потому что Ready: False, и неготовый под в список не попадает.", "The selector is already app=checkout. Endpoints are empty because Ready is False, and a pod that is not ready stays out of the list.");
    }
    const pods = cluster.pods.filter((item) => item.app === "checkout");
    const fixed = pods.length > 0 && pods.every((item) => item.status === "Running" && item.ready !== false) && endpoints(cluster, "shop").length > 0;
    return [
        {
            id: "cause",
            title: tr(lang, "Запишите в ~/cause.txt, почему у сервиса нет адресов. Здесь это readiness.", "Write into ~/cause.txt why the service has no addresses. Here that word is readiness."),
            done: named && cluster.sawCheckout,
            note,
        },
        {
            id: "fix",
            title: tr(lang, "Поды checkout стали Ready, и у сервиса появился адрес.", "The checkout pods became Ready, and the service got an address."),
            done: fixed,
            note: !fixed && cluster.recreatedSame
                ? tr(lang, "Под поднят заново с пробой /healthz. Путь пробы у Deployment не менялся.", "The pod came back with the /healthz probe. The Deployment's probe path did not change.")
                : undefined,
        },
    ];
}
function kubectl(cluster, raw, lang) {
    const stripped = stripNs(raw);
    if (stripped.otherNs)
        return `No resources found in ${stripped.otherNs} namespace.`;
    const args = stripped.args;
    const sub = args[0] ?? "";
    if (sub === "get")
        return get(cluster, args.slice(1));
    if (sub === "describe")
        return describe(cluster, args.slice(1));
    if (sub === "logs")
        return logs(cluster, args.slice(1));
    if (sub === "set")
        return setCmd(cluster, args.slice(1));
    if (sub === "patch")
        return patch(cluster, args.slice(1));
    if (sub === "rollout")
        return rollout(cluster, args.slice(1));
    if (sub === "delete")
        return remove(cluster, args.slice(1));
    if (sub === "apply")
        return tr(lang, "В этой заявке манифесты меняют через kubectl set и kubectl rollout.", "In this incident manifests are changed with kubectl set and kubectl rollout.");
    if (sub === "exec")
        return tr(lang, "Внутрь контейнера здесь не заходят. Состояние пода печатают describe и logs.", "This incident does not enter the container. describe and logs print the pod state.");
    if (!sub)
        return "kubectl controls the Kubernetes cluster manager.";
    return `error: unknown command "${sub}" for "kubectl"`;
}
function get(cluster, args) {
    const head = args.find((arg) => !arg.startsWith("-"));
    if (head === "node" || head === "nodes" || head === "no") {
        return table(["NAME", "STATUS", "ROLES", "AGE", "VERSION"], [
            ["worker-1", "Ready", "<none>", "40d", "v1.31.2"],
            ["worker-2", "Ready", "<none>", "40d", "v1.31.2"],
        ]);
    }
    const parsed = parseResource(args);
    if (!parsed)
        return 'error: you must specify the type of resource to get, for example "kubectl get pods"';
    const { res, name } = parsed;
    const joined = args.join(" ");
    const wide = joined.includes("wide");
    const yaml = joined.includes("yaml");
    const showLabels = args.includes("--show-labels");
    if (showLabels && res === "pod")
        cluster.sawLabels = true;
    if (res === "pod") {
        const pods = name ? matchPods(cluster, name, selector(args)) : filterPods(cluster, selector(args));
        if (name && pods.length === 0)
            return `Error from server (NotFound): pods "${name}" not found`;
        if (yaml && pods[0])
            return podYaml(pods[0]);
        return podTable(pods, { wide, showLabels });
    }
    if (res === "deploy") {
        const items = name ? cluster.deploys.filter((item) => item.name === name) : cluster.deploys;
        if (name && items.length === 0)
            return `Error from server (NotFound): deployments.apps "${name}" not found`;
        if (yaml && items[0])
            return deployYaml(items[0]);
        return table(["NAME", "READY", "UP-TO-DATE", "AVAILABLE", "AGE"], items.map((item) => {
            const owned = cluster.pods.filter((pod) => pod.owner === item.name);
            const ready = owned.filter((pod) => pod.status === "Running" && pod.ready !== false).length;
            return [item.name, `${ready}/${item.replicas}`, String(item.replicas), String(ready), item.age];
        }));
    }
    if (res === "svc") {
        const items = name ? cluster.services.filter((item) => item.name === name) : cluster.services;
        if (name && items.length === 0)
            return `Error from server (NotFound): services "${name}" not found`;
        return table(["NAME", "TYPE", "CLUSTER-IP", "EXTERNAL-IP", "PORT(S)", "AGE"], items.map((item) => [item.name, "ClusterIP", item.clusterIP, "<none>", `${item.port}/TCP`, item.age]));
    }
    const rows = cluster.services.map((item) => {
        const addrs = endpoints(cluster, item.name);
        return [item.name, addrs.length ? addrs.map((ip) => `${ip}:${item.targetPort}`).join(",") : "<none>", item.age];
    });
    return table(["NAME", "ENDPOINTS", "AGE"], rows);
}
function describe(cluster, args) {
    const head = args.find((arg) => !arg.startsWith("-"));
    if (head === "node" || head === "nodes" || head === "no")
        return describeNodes();
    const parsed = parseResource(args);
    if (!parsed)
        return "error: you must specify the type of resource to describe";
    const chosen = selector(args);
    if (parsed.res === "pod") {
        const pods = !parsed.name && !chosen ? cluster.pods : matchPods(cluster, parsed.name, chosen);
        if (pods.length === 0)
            return `Error from server (NotFound): pods "${parsed.name ?? chosen ?? ""}" not found`;
        if (pods.some((item) => item.app === "checkout"))
            cluster.sawCheckout = true;
        if (pods.some((item) => item.listen))
            cluster.sawPodPort = true;
        return pods.map(describePod).join("\n\n");
    }
    if (parsed.res === "deploy") {
        const item = cluster.deploys.find((deploy) => deploy.name === (parsed.name ?? "checkout"));
        if (!item)
            return `Error from server (NotFound): deployments.apps "${parsed.name}" not found`;
        const owned = cluster.pods.filter((pod) => pod.owner === item.name);
        const ready = owned.filter((pod) => pod.status === "Running" && pod.ready !== false).length;
        return [
            `Name:               ${item.name}`,
            "Namespace:          shop",
            `Replicas:           ${item.replicas} desired | ${owned.length} total | ${ready} available`,
            "Selector:           app=" + item.app,
            "Pod Template:",
            `  Labels:           app=${item.app}`,
            "  Containers:",
            `   ${item.name}:`,
            `    Image:          ${item.image}`,
        ].join("\n");
    }
    if (parsed.res === "svc") {
        const item = cluster.services.find((svc) => svc.name === (parsed.name ?? "shop"));
        if (!item)
            return `Error from server (NotFound): services "${parsed.name}" not found`;
        cluster.sawService = true;
        const addrs = endpoints(cluster, item.name);
        return [
            `Name:              ${item.name}`,
            "Namespace:         shop",
            `Selector:          app=${item.selectorApp}`,
            "Type:              ClusterIP",
            `IP:                ${item.clusterIP}`,
            `Port:              ${item.port}/TCP`,
            `TargetPort:        ${item.targetPort}/TCP`,
            `Endpoints:         ${addrs.length ? addrs.map((ip) => `${ip}:${item.targetPort}`).join(",") : "<none>"}`,
        ].join("\n");
    }
    return get(cluster, args);
}
function logs(cluster, args) {
    const selected = selector(args);
    const name = args.find((arg) => !arg.startsWith("-") && arg !== selected && !arg.includes("="));
    const pods = matchPods(cluster, name, selected);
    if (pods.length === 0)
        return "error: pods not found";
    const pod = pods[0];
    if (pod.app === "checkout")
        cluster.sawCheckout = true;
    const head = pods.length > 1 ? `Found ${pods.length} pods, using pod/${pod.name}\n` : "";
    return head + logText(pod);
}
function setCmd(cluster, args) {
    const action = args[0];
    if (action === "image") {
        const parsed = parseResource(args.slice(1));
        const assign = args.find((arg) => arg.includes("=") && !arg.startsWith("-"));
        if (!parsed || parsed.res !== "deploy" || !parsed.name || !assign) {
            return "error: kubectl set image deployment/checkout checkout=shop/checkout:2.3.0";
        }
        const image = assign.slice(assign.indexOf("=") + 1);
        const item = cluster.deploys.find((deploy) => deploy.name === parsed.name);
        if (!item)
            return `Error from server (NotFound): deployments.apps "${parsed.name}" not found`;
        item.revision += 1;
        item.image = image;
        item.history = [...item.history, { rev: item.revision, image }];
        syncDeploy(cluster, item);
        cluster.restartedSame = false;
        cluster.undidWrong = false;
        cluster.recreatedSame = false;
        return `deployment.apps/${item.name} image updated`;
    }
    if (action === "selector") {
        const parsed = parseResource(args.slice(1));
        const assign = args.find((arg) => arg.startsWith("app="));
        if (!parsed || parsed.res !== "svc" || !parsed.name || !assign) {
            return "error: kubectl set selector service/shop app=checkout";
        }
        const item = cluster.services.find((svc) => svc.name === parsed.name);
        if (!item)
            return `Error from server (NotFound): services "${parsed.name}" not found`;
        item.selectorApp = assign.slice("app=".length);
        return `service/${item.name} selector updated`;
    }
    if (action === "resources") {
        const parsed = parseResource(args.slice(1));
        const match = args.join(" ").match(/cpu[=:]([0-9.]+m?)/);
        if (!parsed || parsed.res !== "deploy" || !parsed.name || !match) {
            return "error: kubectl set resources deployment/checkout --requests=cpu=100m";
        }
        const item = cluster.deploys.find((deploy) => deploy.name === parsed.name);
        if (!item)
            return `Error from server (NotFound): deployments.apps "${parsed.name}" not found`;
        item.cpuRequest = match[1];
        syncDeploy(cluster, item);
        cluster.recreatedSame = false;
        return `deployment.apps/${item.name} resource requirements updated`;
    }
    return `error: unknown command "set ${action ?? ""}"`;
}
function patch(cluster, args) {
    const parsed = parseResource(args);
    const joined = args.join(" ");
    if (!parsed?.name)
        return "error: kubectl patch service/shop or deployment/checkout";
    if (parsed.res === "svc") {
        const match = joined.match(/targetPort\D+(\d+)/i);
        if (!match)
            return "error: patch should set spec.ports[0].targetPort";
        const item = cluster.services.find((svc) => svc.name === parsed.name);
        if (!item)
            return `Error from server (NotFound): services "${parsed.name}" not found`;
        item.targetPort = Number(match[1]);
        return `service/${item.name} patched`;
    }
    if (parsed.res === "deploy") {
        const item = cluster.deploys.find((deploy) => deploy.name === parsed.name);
        if (!item)
            return `Error from server (NotFound): deployments.apps "${parsed.name}" not found`;
        const toReady = /["'/]\/ready["']/.test(joined) || /=\/ready\b/.test(joined);
        if (!toReady && !joined.includes("healthz")) {
            return "error: this patch changes the readiness probe path";
        }
        item.probePath = toReady ? "/ready" : "/healthz";
        for (const pod of cluster.pods) {
            if (pod.owner === item.name)
                pod.ready = item.probePath === "/ready";
        }
        cluster.recreatedSame = false;
        return `deployment.apps/${item.name} patched`;
    }
    return "error: kubectl patch service/shop or deployment/checkout";
}
function rollout(cluster, args) {
    const action = args[0];
    const parsed = parseResource(args.slice(1));
    if (!parsed || parsed.res !== "deploy" || !parsed.name) {
        return "error: kubectl rollout history|undo|restart deployment/checkout";
    }
    const item = cluster.deploys.find((deploy) => deploy.name === parsed.name);
    if (!item)
        return `Error from server (NotFound): deployments.apps "${parsed.name}" not found`;
    if (action === "history") {
        const rev = revisionFlag(args, "--revision");
        if (rev) {
            const found = item.history.find((entry) => entry.rev === rev);
            if (!found)
                return `error: revision ${rev} not found`;
            if (found.image.includes("2.3.0"))
                cluster.sawHistory = true;
            return [
                `deployment.apps/${item.name} with revision #${rev}`,
                "Pod Template:",
                `  Labels: app=${item.app}`,
                "  Containers:",
                `   ${item.name}:`,
                `    Image: ${found.image}`,
            ].join("\n");
        }
        return table(["REVISION", "CHANGE-CAUSE"], item.history.map((entry) => [String(entry.rev), "<none>"]));
    }
    if (action === "undo") {
        const to = revisionFlag(args, "--to-revision");
        const target = to
            ? item.history.find((entry) => entry.rev === to)
            : [...item.history].reverse().find((entry) => entry.rev < item.revision);
        if (!target)
            return "error: no rollout history";
        item.revision += 1;
        item.image = target.image;
        item.history = [...item.history, { rev: item.revision, image: target.image }];
        syncDeploy(cluster, item);
        cluster.undidWrong = target.image !== "shop/checkout:2.3.0";
        cluster.restartedSame = false;
        return `deployment.apps/${item.name} rolled back`;
    }
    if (action === "restart") {
        item.revision += 1;
        item.history = [...item.history, { rev: item.revision, image: item.image }];
        syncDeploy(cluster, item);
        cluster.restartedSame = item.image === "shop/checkout:2.3.1";
        return `deployment.apps/${item.name} restarted`;
    }
    return `error: unknown command "rollout ${action ?? ""}"`;
}
function remove(cluster, args) {
    const parsed = parseResource(args);
    if (!parsed || parsed.res !== "pod")
        return "error: kubectl delete pod <name>";
    const pods = matchPods(cluster, parsed.name, selector(args));
    if (pods.length === 0)
        return `Error from server (NotFound): pods "${parsed.name ?? ""}" not found`;
    const names = pods.map((item) => item.name);
    const owners = [...new Set(pods.map((item) => item.owner).filter((owner) => Boolean(owner)))];
    cluster.pods = cluster.pods.filter((item) => !names.includes(item.name));
    for (const owner of owners) {
        const item = cluster.deploys.find((deploy) => deploy.name === owner);
        if (!item)
            continue;
        syncDeploy(cluster, item);
        if (item.image === "shop/checkout:2.3.1" && cluster.kind === "crash")
            cluster.recreatedSame = true;
        if (cluster.kind === "pending" && !fits(item.cpuRequest))
            cluster.recreatedSame = true;
        if (cluster.kind === "ready" && item.probePath !== "/ready")
            cluster.recreatedSame = true;
    }
    return names.map((name) => `pod "${name}" deleted`).join("\n");
}
function curl(cluster, args) {
    const target = args.find((arg) => !arg.startsWith("-")) ?? "";
    const parsed = parseHttp(target);
    const direct = cluster.pods.find((item) => item.ip && parsed.host === item.ip);
    if (direct) {
        const listen = direct.listen ?? 8080;
        if (parsed.port !== listen)
            return `curl: (7) Failed to connect to ${parsed.host} port ${parsed.port} after 4 ms: Couldn't connect to server`;
        cluster.sawPodPort = true;
        if (direct.ready === false && parsed.path.includes("healthz"))
            return "HTTP/1.1 404 Not Found\nno such path";
        return "HTTP/1.1 200 OK\ncheckout";
    }
    if (!/shop|10\.43\.12\.8/.test(parsed.host) && !/shop/.test(target))
        return "curl: (6) Could not resolve host";
    const addrs = endpoints(cluster, "shop");
    if (addrs.length === 0)
        return "HTTP/1.1 502 Bad Gateway\nno endpoints for service/shop";
    const shop = cluster.services.find((item) => item.name === "shop");
    const listen = cluster.pods.find((item) => item.ip === addrs[0])?.listen ?? 8080;
    if ((shop?.targetPort ?? 8080) !== listen) {
        return `HTTP/1.1 502 Bad Gateway\nconnect() failed (111: Connection refused) while connecting to upstream, upstream: "http://${addrs[0]}:${shop?.targetPort ?? 8080}/"`;
    }
    return "HTTP/1.1 200 OK\ncheckout";
}
function parseHttp(raw) {
    const withScheme = /^https?:\/\//.test(raw) ? raw : `http://${raw}`;
    const match = withScheme.match(/^https?:\/\/([^/:]+)(?::(\d+))?(\/[^?#]*)?/);
    if (!match)
        return { host: raw, port: 80, path: "/" };
    return {
        host: match[1],
        port: match[2] ? Number(match[2]) : withScheme.startsWith("https") ? 443 : 80,
        path: match[3] ?? "/",
    };
}
function syncDeploy(cluster, item) {
    cluster.pods = cluster.pods.filter((pod) => pod.owner !== item.name);
    for (let i = 0; i < item.replicas; i++) {
        const status = statusFor(cluster, item);
        const listen = cluster.kind === "port" || cluster.kind === "ready" ? 8081 : undefined;
        const ready = cluster.kind === "ready" ? item.probePath === "/ready" : undefined;
        cluster.pods.push(pod(`${item.name}-7c9d8f9b-r${item.revision}${i}`, item.app, item.image, status, {
            owner: item.name,
            ip: status === "Running" ? `10.0.1.${30 + item.revision * 2 + i}` : "",
            node: i % 2 === 0 ? "worker-1" : "worker-2",
            restarts: status === "Running" ? 0 : 1,
            listen,
            ready,
            request: item.cpuRequest,
            age: "5s",
        }));
    }
}
function statusFor(cluster, item) {
    if (cluster.kind === "pending")
        return fits(item.cpuRequest) ? "Running" : "Pending";
    if (item.image === "shop/checkout:2.3.0")
        return "Running";
    if (item.image === "shop/checkout:2.3.1")
        return cluster.kind === "crash" ? "CrashLoopBackOff" : "Running";
    return "ImagePullBackOff";
}
function fits(value) {
    return cpuMillis(value) > 0 && cpuMillis(value) <= 100;
}
function cpuMillis(value) {
    if (!value)
        return 2000;
    if (value.endsWith("m"))
        return Number(value.slice(0, -1));
    const whole = Number(value);
    return Number.isFinite(whole) ? whole * 1000 : 2000;
}
function endpoints(cluster, name) {
    const item = cluster.services.find((svc) => svc.name === name);
    if (!item)
        return [];
    return cluster.pods
        .filter((pod) => pod.app === item.selectorApp && pod.status === "Running" && pod.ip && pod.ready !== false)
        .map((pod) => pod.ip);
}
function podTable(pods, opts) {
    const headers = ["NAME", "READY", "STATUS", "RESTARTS", "AGE"];
    if (opts.wide)
        headers.push("IP", "NODE");
    if (opts.showLabels)
        headers.push("LABELS");
    return table(headers, pods.map((item) => {
        const row = [
            item.name,
            item.status === "Running" && item.ready !== false ? "1/1" : "0/1",
            item.status,
            String(item.restarts),
            item.age,
        ];
        if (opts.wide)
            row.push(item.ip || "<none>", item.node);
        if (opts.showLabels)
            row.push(`app=${item.app}`);
        return row;
    }));
}
function describePod(item) {
    const lines = [
        `Name:             ${item.name}`,
        "Namespace:        shop",
        `Node:             ${item.node}`,
        `Labels:           app=${item.app}`,
        `Status:           ${item.status === "Running" ? "Running" : "Pending"}`,
        `IP:               ${item.ip || "<none>"}`,
    ];
    if (item.owner)
        lines.push(`Controlled By:    ReplicaSet/${item.owner}-7c9d8f9b`);
    lines.push("Containers:", `  ${item.app}:`, `    Image:        ${item.image}`);
    if (item.listen)
        lines.push(`    Ports:        ${item.listen}/TCP`);
    if (item.status === "Running" && item.ready === false) {
        lines.push("    State:        Running", "    Ready:        False", "    Readiness:    http-get http://:8081/healthz delay=0s timeout=1s period=10s #success=1 #failure=3");
    }
    else if (item.status === "Running") {
        lines.push("    State:        Running", "    Ready:        True");
    }
    else if (item.status === "Pending") {
        lines.push("    State:        Waiting", "      Reason:     Unschedulable", "    Ready:        False");
        if (item.request)
            lines.push("    Requests:", `      cpu:        ${item.request}`);
    }
    else if (item.status === "OOMKilled") {
        lines.push("    State:        Terminated", "      Reason:     OOMKilled", "      Exit Code:  137", "    Ready:        False", "    Limits:", `      memory:     ${item.limit ?? "32Mi"}`);
    }
    else if (item.status === "ImagePullBackOff") {
        lines.push("    State:        Waiting", "      Reason:     ImagePullBackOff", "    Ready:        False");
    }
    else {
        lines.push("    State:        Waiting", "      Reason:     CrashLoopBackOff", "    Last State:   Terminated", "      Reason:     Error", "      Exit Code:  1", "    Ready:        False");
    }
    lines.push(`    Restart Count: ${item.restarts}`, "Events:");
    if (item.status === "Pending") {
        lines.push("  Warning  FailedScheduling  default-scheduler  0/2 nodes are available: 2 Insufficient cpu.");
    }
    else if (item.ready === false) {
        lines.push("  Warning  Unhealthy  kubelet  Readiness probe failed: HTTP probe failed with statuscode: 404");
    }
    else if (item.status === "ImagePullBackOff") {
        lines.push(`  Warning  Failed   kubelet  Failed to pull image "${item.image}": not found`);
        lines.push("  Warning  Failed   kubelet  Error: ErrImagePull");
    }
    else if (item.status === "OOMKilled") {
        lines.push(`  Warning  OOMKilled  kubelet  Container ${item.app} exceeded its memory limit`);
    }
    else if (item.status === "CrashLoopBackOff") {
        lines.push(`  Warning  BackOff  kubelet  Back-off restarting failed container ${item.app}`);
    }
    else {
        lines.push(`  Normal  Started  kubelet  Started container ${item.app}`);
    }
    return lines.join("\n");
}
function logText(item) {
    if (item.status === "Pending")
        return `Error from server (BadRequest): container "${item.app}" in pod "${item.name}" is waiting to start: PodInitializing`;
    if (item.status === "CrashLoopBackOff")
        return "fatal: checkout handler: nil pointer";
    if (item.status === "ImagePullBackOff")
        return `Error from server (BadRequest): container "${item.app}" in pod "${item.name}" is waiting to start: image can't be pulled`;
    if (item.status === "OOMKilled")
        return "killed";
    if (item.ready === false)
        return "listening on :8081\nready at /ready\nGET /healthz 404";
    return item.image.endsWith("2.3.1")
        ? "listening on :8080\ncheckout 2.3.1"
        : "listening on :8080\ncheckout 2.3.0";
}
function podYaml(item) {
    return [
        "apiVersion: v1",
        "kind: Pod",
        "metadata:",
        `  name: ${item.name}`,
        "  namespace: shop",
        "  labels:",
        `    app: ${item.app}`,
        "spec:",
        "  containers:",
        `  - name: ${item.app}`,
        `    image: ${item.image}`,
        "status:",
        `  phase: ${item.status === "Running" ? "Running" : "Pending"}`,
    ].join("\n");
}
function deployYaml(item) {
    return [
        "apiVersion: apps/v1",
        "kind: Deployment",
        "metadata:",
        `  name: ${item.name}`,
        "  namespace: shop",
        "spec:",
        `  replicas: ${item.replicas}`,
        "  template:",
        "    metadata:",
        "      labels:",
        `        app: ${item.app}`,
        "    spec:",
        "      containers:",
        `      - name: ${item.name}`,
        `        image: ${item.image}`,
    ].join("\n");
}
function matchPods(cluster, name, selected) {
    return filterPods(cluster, selected).filter((item) => {
        if (!name)
            return Boolean(selected);
        return item.name === name || item.name.startsWith(name);
    });
}
function filterPods(cluster, selected) {
    if (!selected)
        return cluster.pods;
    const app = selected.startsWith("app=") ? selected.slice(4) : selected;
    return cluster.pods.filter((item) => item.app === app);
}
function selector(args) {
    for (let i = 0; i < args.length; i++) {
        const arg = args[i];
        if (arg === "-l" || arg === "--selector")
            return args[i + 1];
        if (arg.startsWith("-l="))
            return arg.slice(3);
        if (arg.startsWith("--selector="))
            return arg.slice("--selector=".length);
    }
    return undefined;
}
function revisionFlag(args, flag) {
    for (let i = 0; i < args.length; i++) {
        const arg = args[i];
        if (arg === flag)
            return Number(args[i + 1]);
        if (arg.startsWith(`${flag}=`))
            return Number(arg.slice(flag.length + 1));
    }
    return undefined;
}
function parseResource(args) {
    const token = args.find((arg) => !arg.startsWith("-"));
    if (!token)
        return null;
    const slash = token.indexOf("/");
    const kind = slash === -1 ? token : token.slice(0, slash);
    const attached = slash === -1 ? undefined : token.slice(slash + 1);
    const res = resOf(kind);
    if (!res)
        return null;
    if (attached)
        return { res, name: attached };
    const index = args.indexOf(token);
    const next = args[index + 1];
    if (next && !next.startsWith("-") && !next.includes("="))
        return { res, name: next };
    return { res };
}
function resOf(word) {
    const value = word.toLowerCase();
    if (["pod", "pods", "po"].includes(value))
        return "pod";
    if (["deploy", "deployment", "deployments"].includes(value))
        return "deploy";
    if (["svc", "service", "services"].includes(value))
        return "svc";
    if (["ep", "endpoint", "endpoints"].includes(value))
        return "ep";
    return null;
}
function stripNs(args) {
    const out = [];
    let otherNs = "";
    for (let i = 0; i < args.length; i++) {
        const arg = args[i];
        if (arg === "-n" || arg === "--namespace") {
            const ns = args[++i] ?? "";
            if (ns !== "shop" && ns !== "default")
                otherNs = ns;
            continue;
        }
        if (arg.startsWith("--namespace=")) {
            const ns = arg.slice("--namespace=".length);
            if (ns !== "shop" && ns !== "default")
                otherNs = ns;
            continue;
        }
        if (arg === "-o") {
            const value = args[++i] ?? "";
            out.push(value ? `-o=${value}` : "-o");
            continue;
        }
        out.push(arg);
    }
    return { args: out, otherNs };
}
function table(headers, rows) {
    const widths = headers.map((header, index) => Math.max(header.length, ...rows.map((row) => (row[index] ?? "").length)));
    const line = (row) => row.map((cell, index) => cell.padEnd(widths[index] ?? 0)).join("   ");
    return [line(headers), ...rows.map(line)].join("\n");
}
function describeNodes() {
    const one = (name) => [
        `Name:               ${name}`,
        "Roles:              <none>",
        "Allocatable:",
        "  cpu:                2",
        "Allocated resources:",
        "  cpu                1900m (95%)",
    ].join("\n");
    return `${one("worker-1")}\n\n${one("worker-2")}`;
}
function cause(cluster) {
    return (cluster.files[CAUSE] ?? "").toLowerCase();
}
function blankFlags() {
    return {
        sawCheckout: false,
        sawLabels: false,
        sawService: false,
        sawHistory: false,
        sawPodPort: false,
        restartedSame: false,
        undidWrong: false,
        recreatedSame: false,
    };
}
function pod(name, app, image, status, extra = {}) {
    return {
        name,
        app,
        image,
        node: "worker-1",
        ip: "",
        restarts: 0,
        status,
        age: "10m",
        ...extra,
    };
}
function deploy(name, image, revision, replicas, history) {
    return { name, app: name, image, replicas, revision, history, age: "20m" };
}
function svc(selectorApp, targetPort = 8080) {
    return { name: "shop", selectorApp, clusterIP: "10.43.12.8", port: 80, targetPort, age: "20m" };
}
function clone(cluster) {
    return {
        ...cluster,
        files: { ...cluster.files },
        pods: cluster.pods.map((item) => ({ ...item })),
        deploys: cluster.deploys.map((item) => ({ ...item, history: item.history.map((entry) => ({ ...entry })) })),
        services: cluster.services.map((item) => ({ ...item })),
    };
}
function cat(cluster, args) {
    if (args.length === 0)
        return "cat: missing operand";
    return args.map((arg) => {
        const path = expandPath(arg);
        const text = cluster.files[path];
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
