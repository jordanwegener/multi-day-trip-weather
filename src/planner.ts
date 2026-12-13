import dayjs from "dayjs";
import { v4 } from "uuid";
import {
    compressToEncodedURIComponent,
    decompressFromEncodedURIComponent,
} from "lz-string";
export type Stop = {
    id: string;
    name: string;
    lat: number;
    lon: number;
    date: string;
    nights: number;
    notes: string;
};
export type Trip = { id: string; name: string; stops: Stop[] };
export const today = () => dayjs().format("YYYY-MM-DD");
export const add = (date: string, n: number) =>
    dayjs(date).add(n, "day").format("YYYY-MM-DD");
export const diff = (a: string, b: string) => dayjs(a).diff(dayjs(b), "day");
export const end = (s: Stop) => add(s.date, s.nights);
export const fmt = (d: string) => dayjs(d).format("ddd D MMM");
export const blank = (): Trip => ({ id: v4(), name: "", stops: [] });
export const title = (t: Trip) =>
    t.name.trim() ||
    t.stops.map((s) => s.name.split(",")[0]).join(" → ") ||
    "New trip";
export const shift = (ss: Stop[], n: number) =>
    ss.map((s) => ({ ...s, date: add(s.date, n) }));
export function change(
    ss: Stop[],
    i: number,
    count: number,
    s?: Stop,
    move = true,
) {
    const next = ss.slice(i + count);
    const anchor = count ? end(ss[i]) : next[0]?.date;
    const target = s ? end(s) : i ? end(ss[i - 1]) : ss[i]?.date;
    return [
        ...ss.slice(0, i),
        ...(s ? [s] : []),
        ...(move && anchor && target
            ? shift(next, diff(target, anchor))
            : next),
    ];
}
export function reorder(ss: Stop[], i: number, j: number) {
    const a = ss.slice();
    a.splice(j, 0, ...a.splice(i, 1));
    let d = ss[0].date;
    return a.map((s, k) => {
        const date = d;
        d = add(
            date,
            s.nights + (ss[k + 1] ? diff(ss[k + 1].date, end(ss[k])) : 0),
        );
        return { ...s, date };
    });
}
export const key = "tripcast.library.v2";
export type Library = { active: string; trips: Trip[] };
export function load(): Library {
    const saved = localStorage.getItem(key);
    if (saved) return JSON.parse(saved);
    const trips = Object.entries(
        JSON.parse(localStorage.getItem("weather_trips") || "{}") as Record<
            string,
            Destination[]
        >,
    ).map(([name, ds]) => ({
        id: v4(),
        name,
        stops: ds.map((s) => ({
            id: s.id,
            name: s.name,
            ...s.coords,
            date: dayjs(s.fromDate).format("YYYY-MM-DD"),
            nights: dayjs(s.toDate)
                .startOf("day")
                .diff(dayjs(s.fromDate).startOf("day"), "day"),
            notes: s.notes || "",
        })),
    }));
    const current =
        trips.find(
            (t) => t.name === localStorage.getItem("weather_current_trip"),
        ) || blank();
    return {
        active: current.id,
        trips: trips.includes(current) ? trips : [current, ...trips],
    };
}
export const pack = (t: Trip, notes: boolean) =>
    compressToEncodedURIComponent(
        JSON.stringify([
            1,
            title(t),
            t.stops.map((s) => [
                s.name,
                s.lat,
                s.lon,
                s.date,
                s.nights,
                notes ? s.notes : "",
            ]),
        ]),
    );
export function unpack(raw: string): Trip {
    if (raw.length > 20000) throw Error();
    const [v, name, list] = JSON.parse(
        decompressFromEncodedURIComponent(raw) || "",
    );
    if (
        v !== 1 ||
        typeof name !== "string" ||
        !Array.isArray(list) ||
        !list.length ||
        list.length > 100
    )
        throw Error();
    return {
        id: v4(),
        name,
        stops: list.map(([place, lat, lon, date, nights, notes]) => {
            if (
                typeof place !== "string" ||
                typeof notes !== "string" ||
                !Number.isFinite(lat) ||
                Math.abs(lat) > 90 ||
                !Number.isFinite(lon) ||
                Math.abs(lon) > 180 ||
                typeof date !== "string" ||
                add(date, 0) !== date ||
                !Number.isInteger(nights) ||
                nights < 0 ||
                nights > 365
            )
                throw Error();
            return { id: v4(), name: place, lat, lon, date, nights, notes };
        }),
    };
}
