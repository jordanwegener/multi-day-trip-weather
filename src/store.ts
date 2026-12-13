import create from "zustand";
type Settings = {
    colorMode: "light" | "dark";
    tempScale: "C" | "F";
    toggleColorMode: () => void;
    switchTempScale: () => void;
};
export default create<Settings>((set) => ({
    colorMode:
        localStorage.getItem("tripcast_theme") === "light" ? "light" : "dark",
    tempScale: localStorage.getItem("tripcast_unit") === "F" ? "F" : "C",
    toggleColorMode: () =>
        set((state) => {
            const colorMode = state.colorMode === "dark" ? "light" : "dark";
            localStorage.setItem("tripcast_theme", colorMode);
            return { colorMode };
        }),
    switchTempScale: () =>
        set((state) => {
            const tempScale = state.tempScale === "C" ? "F" : "C";
            localStorage.setItem("tripcast_unit", tempScale);
            return { tempScale };
        }),
}));
