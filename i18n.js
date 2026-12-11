import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { createContext, useContext, useEffect, useState } from "react";
import { bundles } from "./text.js";
const STORAGE = "lesson-lang";
const Context = createContext(null);
export function LanguageProvider({ children }) {
    const [lang, setLangState] = useState(() => (localStorage.getItem(STORAGE) === "ru" ? "ru" : "en"));
    useEffect(() => {
        document.documentElement.lang = lang;
    }, [lang]);
    function setLang(next) {
        setLangState(next);
        localStorage.setItem(STORAGE, next);
    }
    return _jsx(Context.Provider, { value: { lang, setLang, text: bundles[lang] }, children: children });
}
export function useI18n() {
    const value = useContext(Context);
    if (!value)
        throw new Error("useI18n outside LanguageProvider");
    return value;
}
export function LangSwitch() {
    const { lang, setLang, text } = useI18n();
    return (_jsxs("div", { className: "lang-switch", role: "group", "aria-label": text.language, children: [_jsx("button", { type: "button", "aria-pressed": lang === "ru", onClick: () => setLang("ru"), children: "RU" }), _jsx("button", { type: "button", "aria-pressed": lang === "en", onClick: () => setLang("en"), children: "EN" })] }));
}
