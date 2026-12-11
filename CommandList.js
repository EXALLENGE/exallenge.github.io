import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
export function CommandList({ title, commands }) {
    return (_jsxs(_Fragment, { children: [_jsx("p", { className: "lede", children: title }), _jsx("ul", { className: "commands", children: commands.map((item) => {
                    const [name, rest] = item.split(" — ");
                    return (_jsxs("li", { children: [_jsx("code", { children: name }), rest ? ` — ${rest}` : ""] }, item));
                }) })] }));
}
