import { tr } from "./lang.js";
const ADDRESS = "10.0.1.50";
const GATEWAY = "10.0.1.1";
export function createInstall() {
    return {
        power: false,
        media: false,
        screen: "off",
        sawInstaller: false,
        address: "",
        gateway: "",
        installTried: false,
        installed: false,
        savedAddress: "",
        savedGateway: "",
        sshTried: false,
        ssh: false,
    };
}
export function powerOn(server) {
    if (server.power)
        return server;
    return { ...server, power: true, screen: "bios" };
}
export function attachMedia(server) {
    if (server.media)
        return server;
    return { ...server, media: true };
}
export function bootDisk(server) {
    if (!server.power)
        return server;
    if (server.installed)
        return { ...server, screen: "os", ssh: false };
    return { ...server, screen: "disk", ssh: false };
}
export function bootUsb(server) {
    if (!server.power || !server.media)
        return server;
    return { ...server, screen: "installer", sawInstaller: true, ssh: false };
}
export function draft(server, field, value) {
    return { ...server, [field]: value };
}
export function install(server) {
    if (server.screen !== "installer" && server.screen !== "done")
        return server;
    const address = server.address.trim();
    const gateway = server.gateway.trim();
    if (!address || !gateway)
        return { ...server, installTried: true };
    return {
        ...server,
        installTried: true,
        installed: true,
        savedAddress: address,
        savedGateway: gateway,
        screen: "done",
        ssh: false,
        sshTried: false,
    };
}
export function runSsh(server, command) {
    const line = command.trim();
    if (line !== "ssh 10.0.1.50")
        return { server, output: "command not found" };
    if (server.installed && server.savedAddress === ADDRESS) {
        return { server: { ...server, sshTried: true, ssh: true }, output: "root@db1:~#" };
    }
    return {
        server: { ...server, sshTried: true, ssh: false },
        output: "ssh: connect to host 10.0.1.50 port 22: Connection timed out",
    };
}
export function goalFor(step, server, lang = "ru") {
    if (step === "power") {
        return {
            id: "power",
            title: tr(lang, "На экране iDRAC виден BIOS.", "The iDRAC screen shows the BIOS."),
            done: server.power,
            note: server.power ? undefined : tr(lang, "Экран пустой: сервер выключен.", "The screen is blank: the server is off."),
        };
    }
    if (step === "media") {
        return {
            id: "media",
            title: tr(lang, "На экране открыт установщик Ubuntu.", "The Ubuntu installer is on the screen."),
            done: server.sawInstaller,
            note: server.sawInstaller
                ? undefined
                : !server.power
                    ? tr(lang, "Сервер ещё выключен.", "The server is still off.")
                    : !server.media
                        ? tr(lang, "Образ Ubuntu ещё не подключён.", "The Ubuntu image is not attached yet.")
                        : tr(lang, "В меню загрузки выбрана не флешка.", "The boot menu is not on the USB stick."),
        };
    }
    if (step === "address") {
        const addressOk = server.savedAddress === ADDRESS;
        const gatewayOk = server.savedGateway === GATEWAY;
        const done = server.installed && addressOk && gatewayOk;
        let note;
        if (!server.sawInstaller)
            note = tr(lang, "Сначала на экране должен открыться установщик.", "The installer has to be on the screen first.");
        else if (server.installTried && (!server.address.trim() || !server.gateway.trim()))
            note = tr(lang, "Нужны и адрес, и шлюз.", "Both the address and the gateway are required.");
        else if (!server.installed)
            note = tr(lang, "Установщик ещё не записал netplan.", "The installer has not written netplan yet.");
        else if (!addressOk)
            note = tr(lang, "SSH ждёт 10.0.1.50. Сейчас записан другой адрес.", "SSH asks for 10.0.1.50. A different address is written.");
        else if (!gatewayOk)
            note = tr(lang, "Шлюз комнаты — 10.0.1.1. Сейчас записан другой.", "The room's gateway is 10.0.1.1. A different one is written.");
        return {
            id: "address",
            title: tr(lang, "В netplan записаны адрес 10.0.1.50 и шлюз 10.0.1.1.", "netplan has address 10.0.1.50 and gateway 10.0.1.1."),
            done,
            note,
        };
    }
    let note;
    if (server.sshTried && !server.ssh) {
        note = server.installed && server.savedAddress !== ADDRESS
            ? tr(lang, "Сервер поднялся с другим адресом, поэтому 10.0.1.50 молчит.", "The server came up with another address, so 10.0.1.50 stays silent.")
            : tr(lang, "Машина по адресу 10.0.1.50 не отвечает.", "No machine answers at 10.0.1.50.");
    }
    return {
        id: "ssh",
        title: tr(lang, "ssh на 10.0.1.50 пускает внутрь, приглашение root@db1.", "ssh to 10.0.1.50 gets in, and the prompt is root@db1."),
        done: server.ssh,
        note,
    };
}
