import { useState, useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Stop, fmt, add, diff, end, today } from "./planner";
import { Weather, coords, temp, useWeather } from "./weather";
import { label } from "./Forecast";
import { v4 } from "uuid";
type Line = [number, number][];
export default function RouteMap({
    ss,
    data,
    f,
    insert,
    readOnly,
}: {
    ss: Stop[];
    data: Weather;
    f: boolean;
    insert: (s: Stop) => void;
    readOnly: boolean;
}) {
    const box = useRef<HTMLDivElement>(null),
        map = useRef<L.Map>();
    const [pin, setPin] = useState<L.LatLng>(),
        [lines, setLines] = useState<Line[]>([]),
        [error, fail] = useState(false);
    const [offset, set] = useState(0);
    const start = ss.map((s) => s.date).sort()[0] || today(),
        last = ss.map(end).sort().pop() || start;
    const date = add(start, offset);
    const route = ss.map((s) => s.lon + "," + s.lat).join(";");
    useEffect(() => {
        const m = L.map(box.current!).setView([-37, 145], 6);
        map.current = m;
        L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
            attribution:
                '© <a href="https://openstreetmap.org/copyright">OpenStreetMap</a>',
            maxZoom: 19,
        }).addTo(m);
        m.on("click", (e) => setPin(e.latlng));
        if (route)
            m.fitBounds(
                route
                    .split(";")
                    .map(
                        (pair) =>
                            pair.split(",").map(Number).reverse() as [
                                number,
                                number,
                            ],
                    ),
                { padding: [65, 65], maxZoom: 10 },
            );
        const ctrl = new AbortController();
        if (route.includes(";"))
            fetch(
                "https://router.project-osrm.org/route/v1/driving/" +
                    route +
                    "?overview=false&steps=true&geometries=geojson",
                { signal: ctrl.signal },
            )
                .then((r) => r.json())
                .then((r) => {
                    const paths: Line[] = r.routes[0].legs.map((leg: any) =>
                        leg.steps.flatMap((step: any) =>
                            step.geometry.coordinates.map(
                                ([x, y]: number[]) => [y, x],
                            ),
                        ),
                    );
                    if (!ctrl.signal.aborted) {
                        setLines(paths);
                        paths.forEach((path) =>
                            L.polyline(path, { color: "#299e78" }).addTo(m),
                        );
                    }
                })
                .catch(() => {
                    if (!ctrl.signal.aborted) fail(true);
                });
        return () => {
            ctrl.abort();
            m.remove();
        };
    }, [route]);
    const mids = lines.flatMap((line, i) => {
        const point = line[Math.floor(line.length / 2)];
        return point
            ? [
                  {
                      ...ss[i],
                      lat: point[0],
                      lon: point[1],
                      date: end(ss[i]),
                      nights: 0,
                  },
              ]
            : [];
    });
    const mid = useWeather(mids);
    useEffect(() => {
        const layer = L.layerGroup().addTo(map.current!);
        if (error)
            L.polyline(
                ss.map((s) => [s.lat, s.lon]),
                { dashArray: "5 7" },
            ).addTo(layer);
        function marker(s: Stop, i: number, road: boolean) {
            const w = (road ? mid.data : data)[coords(s)]?.days[date];
            const node = document.createElement("span");
            node.className = "pin" + (road ? " road" : "");
            node.textContent =
                (road ? "◆" : i + 1) +
                " " +
                (w
                    ? (w.code == null
                          ? "≈"
                          : w.code <= 1
                            ? "☀"
                            : w.code >= 51
                              ? "☂"
                              : "☁") + temp(w.high, f)
                    : "—");
            const info = document.createElement("span");
            info.textContent =
                (road ? "En route" : s.name) +
                " · " +
                fmt(date) +
                " · " +
                (w ? w.kind + " " + label(w) : "No data");
            L.marker([s.lat, s.lon], {
                icon: L.divIcon({
                    html: node,
                    className: "",
                    iconSize: [72, 28],
                }),
            })
                .bindPopup(info)
                .addTo(layer);
        }
        ss.forEach((s, i) => marker(s, i, false));
        mids.forEach((s, i) => marker(s, i, true));
        if (pin) L.circleMarker(pin).addTo(layer);
        return () => {
            layer.remove();
        };
    }, [ss, mids, data, mid.data, error, date, f, pin]);
    return (
        <section className="panel">
            <div className="row">
                <h2>Route weather</h2>
                <b>{fmt(date)}</b>
            </div>
            <input
                aria-label="Map date"
                type="range"
                min={0}
                max={diff(last, start)}
                value={offset}
                onChange={(e) => set(+e.target.value)}
            />
            <p>
                {!readOnly && "Tap the map to add a stop."} ◆ Road sample · ≈
                Historical high
            </p>
            {!readOnly && pin && (
                <button
                    className="primary"
                    onClick={() =>
                        insert({
                            id: v4(),
                            lat: pin.lat,
                            lon: pin.lng,
                            name:
                                pin.lat.toFixed(3) + ", " + pin.lng.toFixed(3),
                            date: ss.length ? end(ss[ss.length - 1]) : today(),
                            nights: 1,
                            notes: "",
                        })
                    }
                >
                    Add selected location
                </button>
            )}
            <div ref={box} className="map" />
            <p>
                {error
                    ? "Road directions unavailable. Dashed lines connect stops directly."
                    : "Driving route by OSRM · One weather sample near the middle of each leg."}
            </p>
            {mids.map((s, i) => {
                const w = mid.data[coords(s)]?.days[date];
                return (
                    <p key={i}>
                        {i + 1} → {i + 2} ·{" "}
                        {w
                            ? label(w) +
                              " " +
                              temp(w.high, f) +
                              " · " +
                              numRain(w.rain)
                            : "No reading yet"}
                    </p>
                );
            })}
        </section>
    );
}
const numRain = (n: number | null) => (n == null ? "—" : n + " mm");
