import axios from "axios";
import dayjs from "dayjs";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import useStore from "../store";

type ForecastResponse = {
    daily?: {
        time: string[];
        weathercode: Array<number | null>;
        temperature_2m_min: Array<number | null>;
        temperature_2m_max: Array<number | null>;
    };
};

const coordinateKey = ({ lat, lon }: Destination["coords"]) =>
    `${lat.toFixed(2)},${lon.toFixed(2)}`;

export const useForecast = (trip: Destination[]) => {
    const forecasts = useStore((state) => state.forecasts);
    const addForecast = useStore((state) => state.addForecast);
    const pending = useRef(new Set<string>());
    const [failed, setFailed] = useState<Record<string, boolean>>({});

    const request = useCallback(async (coords: Destination["coords"]) => {
        const key = coordinateKey(coords);
        if (pending.current.has(key)) return;
        pending.current.add(key);
        setFailed((previous) => previous[key] ? { ...previous, [key]: false } : previous);
        try {
            const { data } = await axios.get<ForecastResponse>("https://api.open-meteo.com/v1/forecast", {
                params: {
                    latitude: coords.lat.toFixed(2),
                    longitude: coords.lon.toFixed(2),
                    daily: "temperature_2m_max,temperature_2m_min,weathercode",
                    timezone: "auto",
                    past_days: 14,
                    forecast_days: 16,
                },
                timeout: 10000,
            });
            const daily = data.daily;
            if (!daily?.time?.length) throw new Error("Missing daily forecast");
            const byDate: Record<string, Forecast> = {};
            daily.time.forEach((date, index) => {
                const weathercode = daily.weathercode[index];
                const tempMin = daily.temperature_2m_min[index];
                const tempMax = daily.temperature_2m_max[index];
                if (typeof weathercode === "number" && typeof tempMin === "number" && typeof tempMax === "number") {
                    byDate[date] = { weathercode, tempMin, tempMax };
                }
            });
            addForecast(coords, byDate);
        } catch {
            setFailed((previous) => ({ ...previous, [key]: true }));
        } finally {
            pending.current.delete(key);
        }
    }, [addForecast]);

    useEffect(() => {
        for (const { coords } of trip) {
            const key = coordinateKey(coords);
            if (!forecasts.has(key) && !failed[key]) void request(coords);
        }
    }, [trip, forecasts, failed, request]);

    const stops: DestinationWithData[] = useMemo(() => trip.map((destination) => {
        const key = coordinateKey(destination.coords);
        const byDate = forecasts.get(key);
        const start = dayjs(destination.fromDate).startOf("day");
        const end = dayjs(destination.toDate).startOf("day");
        const count = Math.max(0, end.diff(start, "day") + 1 || 0);
        return {
            ...destination,
            forecastStatus: byDate ? "ready" : failed[key] ? "error" : "loading",
            forecasts: Array.from({ length: count }, (_, index) => {
                const date = start.add(index, "day").format("YYYY-MM-DD");
                return byDate?.[date] ? { date, ...byDate[date] } : null;
            }),
        };
    }), [trip, forecasts, failed]);

    return { stops, retryForecast: request };
};
