export const signals = [
    ["ping: connect: Network is unreachable", "L3", "У ядра нет маршрута, пакет даже не отправили. Смотреть ip route."],
    ["Destination Host Unreachable", "L2", "Сосед или шлюз не ответил на ARP. Смотреть ip neigh."],
    ["curl: (6) Could not resolve host", "DNS", "Имя не стало адресом. Смотреть resolv.conf и dig."],
    ["curl: (7) Connection refused", "L4", "Машина жива, этот порт закрыт. Отказ приходит сразу."],
    ["curl: (28) Timeout was reached", "L3 или L4", "Ответа нет: фильтр, нет маршрута или машина выключена. Тишина — не отказ."],
    ["curl: (60) SSL certificate problem", "TLS", "Срок, имя или цепочка сертификата."],
    ["HTTP 502 / 504", "L7", "Прокси не получил ответ приложения или не дождался его. Причина в error.log."],
];
