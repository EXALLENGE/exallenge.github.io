const SUPABASE_URL = "https://xkbjygalfmrsfqvzlsie.supabase.co";
const SUPABASE_KEY = "sb_publishable_ctQqHF59ppEok4Sidn4D8w_NYG53NGw";
const BROWSER_KEY = "lesson-browser";
function browserId() {
    const existing = localStorage.getItem(BROWSER_KEY);
    if (existing)
        return existing;
    const id = crypto.randomUUID();
    localStorage.setItem(BROWSER_KEY, id);
    return id;
}
export function track(event) {
    try {
        void fetch(`${SUPABASE_URL}/rest/v1/visits`, {
            method: "POST",
            keepalive: true,
            headers: {
                apikey: SUPABASE_KEY,
                Authorization: `Bearer ${SUPABASE_KEY}`,
                "Content-Type": "application/json",
                Prefer: "return=minimal",
            },
            body: JSON.stringify({
                browser_id: browserId(),
                path: event.path ?? location.pathname,
                lang: event.lang ?? document.documentElement.lang,
                kind: event.kind,
                incident: event.incident ?? null,
                detail: event.detail ?? null,
            }),
        });
    }
    catch {
        // A blocked request should not stop the lesson.
    }
}
