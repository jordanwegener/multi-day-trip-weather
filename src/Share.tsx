import { useRef, useState } from "react";
import { toPng } from "html-to-image";
import { Trip, pack, title, fmt } from "./planner";
import { Weather, rows, temp, num } from "./weather";
import { label } from "./Forecast";
export function Share({ t, data, f }: { t: Trip; data: Weather; f: boolean }) {
    const [notes, include] = useState(false),
        [status, set] = useState("");
    const ref = useRef<HTMLDivElement>(null);
    const url = window.location.origin + "/#trip=" + pack(t, notes);
    const text = [
        title(t),
        ...t.stops.map((s) =>
            [
                s.name,
                ...rows([s], data).map(
                    ({ date, w }) =>
                        fmt(date) +
                        " " +
                        date.slice(0, 4) +
                        " · " +
                        (w
                            ? w.kind +
                              " · " +
                              (w.code != null ? label(w) + " · " : "") +
                              temp(w.low, f) +
                              "–" +
                              temp(w.high, f) +
                              (f ? "F" : "C") +
                              " · " +
                              num(w.rain, " mm")
                            : "Unavailable"),
                ),
                notes ? s.notes : "",
            ]
                .filter(Boolean)
                .join("\n"),
        ),
        "Weather by Open-Meteo",
    ].join("\n\n");
    async function copy(v: string) {
        try {
            await navigator.clipboard.writeText(v);
            set("Copied");
        } catch {
            set("Copy unavailable. Select the text below.");
        }
    }
    async function image() {
        try {
            const a = document.createElement("a");
            a.href = await toPng(ref.current!, {
                pixelRatio: 2,
                skipFonts: true,
            });
            a.download = "TripCast.png";
            a.click();
            set("Image ready");
        } catch {
            set("Could not create image. Try copying text.");
        }
    }
    return (
        <div className="stack">
            <h2>Share trip</h2>
            <p>
                Anyone with this link can open a copy with fresh weather. Later
                edits stay on your device.
            </p>
            <label>
                <input
                    type="checkbox"
                    checked={notes}
                    onChange={() => {
                        include(!notes);
                        set("");
                    }}
                />
                Include stop notes
            </label>
            <div className="actions">
                <button
                    disabled={url.length > 20000 || t.stops.length > 100}
                    onClick={() => copy(url)}
                >
                    Copy link
                </button>
                <button onClick={() => copy(text)}>Copy text</button>
                <button onClick={image}>Save image</button>
            </div>
            {url.length > 20000 || t.stops.length > 100 ? (
                <p>Trip too large for a link. Share text or an image.</p>
            ) : (
                <input
                    aria-label="Trip link"
                    readOnly
                    value={url}
                    onFocus={(e) => e.target.select()}
                />
            )}
            <span role="status">{status}</span>
            <div className="export" ref={ref}>
                {text}
            </div>
        </div>
    );
}
