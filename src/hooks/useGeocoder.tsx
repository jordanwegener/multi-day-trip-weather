import axios from "axios";
import { useEffect, useRef, useState } from "react";

type ApiPlace = {
    id: number;
    name: string;
    latitude: number;
    longitude: number;
    admin1?: string;
    country?: string;
};

const noPlaces: GeocodedPlace[] = [];

export const useGeocoder = () => {
    const [query, setQuery] = useState("");
    const [attempt, setAttempt] = useState(0);
    const [response, setResponse] = useState<{
        term: string;
        attempt: number;
        places: GeocodedPlace[];
        failed: boolean;
    }>();
    const cache = useRef(new Map<string, GeocodedPlace[]>());
    const term = query.trim();

    useEffect(() => {
        if (term.length < 2 || cache.current.has(term)) return;
        const controller = new AbortController();
        const timer = window.setTimeout(async () => {
            try {
                const { data } = await axios.get<{ results?: ApiPlace[] }>(
                    "https://geocoding-api.open-meteo.com/v1/search",
                    { params: { name: term, count: 5 }, signal: controller.signal, timeout: 10000 },
                );
                if (controller.signal.aborted) return;
                const places = (data.results ?? []).map((place) => ({
                    id: String(place.id),
                    label: [place.name, place.admin1, place.country].filter(Boolean).join(", "),
                    coordinates: { lat: place.latitude, lon: place.longitude },
                }));
                cache.current.set(term, places);
                setResponse({ term, attempt, places, failed: false });
            } catch {
                if (!controller.signal.aborted) setResponse({ term, attempt, places: noPlaces, failed: true });
            }
        }, 350);
        return () => {
            window.clearTimeout(timer);
            controller.abort();
        };
    }, [term, attempt]);

    const cached = cache.current.get(term);
    const latest = response?.term === term && response.attempt === attempt ? response : undefined;
    return {
        query,
        setQuery,
        results: cached ?? latest?.places ?? noPlaces,
        isLoading: term.length >= 2 && !cached && !latest,
        isError: Boolean(latest?.failed),
        retry: () => setAttempt((value) => value + 1),
    };
};
