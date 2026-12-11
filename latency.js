import { tr } from "./lang.js";
export function runQuery(expression, lang = "ru") {
    const sec = tr(lang, "с", "s");
    const routes = [
        { labels: 'route="/catalog"', value: `0.09 ${sec}` },
        { labels: 'route="/search"', value: `0.14 ${sec}` },
        { labels: 'route="/checkout"', value: `2.40 ${sec}` },
    ];
    const instances = [
        { labels: 'instance="api-0" route="/checkout"', value: `2.30 ${sec}` },
        { labels: 'instance="api-1" route="/checkout"', value: `2.50 ${sec}` },
        { labels: 'instance="api-2" route="/checkout"', value: `2.40 ${sec}` },
    ];
    const load = [{ labels: tr(lang, "сейчас / час назад", "now / an hour ago"), value: "1.04" }];
    const pool = [
        { labels: 'instance="api-0"', value: "0.96" },
        { labels: 'instance="api-1"', value: "0.94" },
        { labels: 'instance="api-2"', value: "0.97" },
    ];
    const versions = [{ labels: 'version="2.3.1"', value: tr(lang, "3 экземпляра", "3 instances") }];
    const query = expression.toLowerCase().replace(/\s+/g, "");
    if (!query)
        return { error: tr(lang, "Введите запрос.", "Enter a query.") };
    const quantile = query.includes("histogram_quantile") && query.includes("0.99");
    const duration = query.includes("http_request_duration_seconds_bucket");
    const byRoute = /by\((?:le,)?route(?:,le)?\)/.test(query) || /by\(route,le\)/.test(query);
    const byInstance = /by\([^)]*instance/.test(query);
    const checkout = query.includes("checkout");
    if (quantile && duration && checkout && byInstance) {
        return {
            rows: instances,
            reading: tr(lang, "Все три экземпляра одинаково медленные. Дело не в одном больном поде.", "All three instances are equally slow. It is not one sick pod."),
            marks: ["instances"],
        };
    }
    if (quantile && duration && byRoute && !checkout) {
        return {
            rows: routes,
            reading: tr(lang, "Медленный только /checkout: 2.4 с. Каталог и поиск отвечают быстрее 0.2 с.", "Only /checkout is slow: 2.4 s. Catalog and search answer in under 0.2 s."),
            marks: ["routes"],
        };
    }
    if (query.includes("offset") && query.includes("1h") && query.includes("http_requests_total") && query.includes("/")) {
        return {
            rows: load,
            reading: tr(lang, "Нагрузка — 1.04 от той, что была час назад. Всплеска трафика нет.", "Load is 1.04 of what it was an hour ago. There is no traffic spike."),
            marks: ["load"],
        };
    }
    if (query.includes("db_pool_saturation")) {
        return {
            rows: pool,
            reading: tr(lang, "Пул соединений с базой заполнен на 94–97%. Запросы ждут свободное соединение.", "The database connection pool is 94–97% full. Requests are waiting for a free connection."),
            marks: ["pool"],
        };
    }
    if (query.includes("app_build_info")) {
        return {
            rows: versions,
            reading: tr(lang, "Все три экземпляра на версии 2.3.1. Её выложили 12 минут назад, до этого работала 2.3.0.", "All three instances are on version 2.3.1. It was deployed 12 minutes ago; before that, 2.3.0 was running."),
            marks: ["version"],
        };
    }
    return {
        error: tr(lang, "Этот тренажёр отвечает только на метрики инцидента api: латентность, число запросов, пул базы и версию. Точную форму запроса можно открыть подсказкой.", "This exercise only answers the api incident metrics: latency, request rate, the database pool, and the version. A hint shows the exact query shape."),
    };
}
