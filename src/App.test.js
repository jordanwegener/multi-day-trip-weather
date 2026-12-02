import { act, renderHook, waitFor } from "@testing-library/react";
import axios from "axios";
import { useForecast } from "./hooks/useForecast";
import useStore from "./store";

jest.mock("axios", () => ({ get: jest.fn() }));

const stop = {
    id: "melbourne",
    name: "Melbourne",
    coords: { lat: -37.81, lon: 144.96 },
    fromDate: new Date(2027, 0, 5),
    toDate: new Date(2027, 0, 6),
};

const oneDay = {
    data: {
        daily: {
            time: ["2027-01-05"],
            weathercode: [0],
            temperature_2m_min: [15],
            temperature_2m_max: [24],
        },
    },
};

beforeEach(() => {
    axios.get.mockReset();
    useStore.setState({ forecasts: new Map() });
});

test("retains uncovered calendar days and shares requests for the same location", async () => {
    axios.get.mockResolvedValue(oneDay);
    const { result } = renderHook(() => useForecast([stop, { ...stop, id: "second-stop" }]));

    await waitFor(() => expect(result.current.stops[0].forecastStatus).toBe("ready"));
    expect(axios.get).toHaveBeenCalledTimes(1);
    expect(result.current.stops[0].forecasts).toEqual([
        { date: "2027-01-05", weathercode: 0, tempMin: 15, tempMax: 24 },
        null,
    ]);
});

test("retries a failed forecast for the same location", async () => {
    axios.get.mockRejectedValueOnce(new Error("Network offline")).mockResolvedValueOnce(oneDay);
    const { result } = renderHook(() => useForecast([stop]));

    await waitFor(() => expect(result.current.stops[0].forecastStatus).toBe("error"));
    await act(() => result.current.retryForecast(stop.coords));
    expect(result.current.stops[0].forecastStatus).toBe("ready");
    expect(axios.get).toHaveBeenCalledTimes(2);
});
