import "./App.css";
import { useMemo, useEffect } from "react";
import useStore from "./store";
import { createBrowserRouter, RouterProvider } from "react-router-dom";
import { Home } from "./routes/Home";
import { createTheme, ThemeProvider } from "@mui/material";

const router = createBrowserRouter([
    {
        path: "/",
        element: <Home />,
    },
    // {
    //     path: "/trip/:tripId",
    //     element: <Trip />,
    // },
]);

function App() {
    const { colorMode } = useStore();

    useEffect(() => {
        const root = document.documentElement;
        root.dataset.theme = colorMode;
    }, [colorMode]);

    const theme = useMemo(() => createTheme({
        palette: {
            mode: colorMode,
            primary: {
                main: colorMode === "dark" ? "#b7ebcb" : "#22664e",
            },
            secondary: {
                main: colorMode === "dark" ? "#b4cad3" : "#395d6e",
            },
            background: {
                default: colorMode === "dark" ? "#101c20" : "#eef4f1",
                paper: colorMode === "dark" ? "#18272c" : "#ffffff",
            },
            text: {
                primary: colorMode === "dark" ? "#eef7f3" : "#1b312b",
                secondary: colorMode === "dark" ? "#adc0bd" : "#435d57",
            },
        },
        typography: {
            fontFamily: [
                "Inter",
                "-apple-system",
                "BlinkMacSystemFont",
                "sans-serif",
            ].join(","),
            h4: {
                fontFamily: "Outfit",
                fontWeight: 800,
            },
            h5: {
                fontFamily: "Outfit",
                fontWeight: 600,
            },
            h6: {
                fontFamily: "Outfit",
                fontWeight: 400,
            },
        },
        components: {
            MuiButton: {
                defaultProps: {
                    size: "large",
                },
                styleOverrides: {
                    root: {
                        borderRadius: "12px",
                        textTransform: "none",
                        fontWeight: 600,
                    },
                },
            },
            MuiCard: {
                styleOverrides: {
                    root: {
                        borderRadius: "16px",
                        backgroundImage: "none",
                    },
                },
            },
        },
    }), [colorMode]);

    return (
        <ThemeProvider theme={theme}>
            <RouterProvider router={router} />
        </ThemeProvider>
    );
}

export default App;
