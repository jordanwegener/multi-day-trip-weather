import { Box, Button, IconButton, Tooltip, Typography } from "@mui/material";
import { DarkModeOutlined, ExploreOutlined, HelpOutline, LightModeOutlined } from "@mui/icons-material";
import { useState } from "react";
import useStore from "../store";
import { HelpModal } from "./HelpModal";

export const Header = () => {
    const { tempScale, switchTempScale, colorMode, toggleColorMode } = useStore();
    const [isHelpOpen, setIsHelpOpen] = useState(false);
    const themeLabel = `Switch to ${colorMode === "dark" ? "light" : "dark"} mode`;

    return (
        <header className="trip-header">
            <div className="trip-header-inner">
                <Box display="flex" alignItems="center" gap={1.25}>
                    <span className="trip-brand-icon"><ExploreOutlined /></span>
                    <Typography component="span" className="trip-wordmark">TripCast</Typography>
                </Box>
                <Box display="flex" alignItems="center" gap={0.75}>
                    <Tooltip title="How to use TripCast">
                        <IconButton aria-label="How to use TripCast" onClick={() => setIsHelpOpen(true)}><HelpOutline /></IconButton>
                    </Tooltip>
                    <Tooltip title={themeLabel}>
                        <IconButton aria-label={themeLabel} onClick={toggleColorMode}>
                            {colorMode === "dark" ? <LightModeOutlined /> : <DarkModeOutlined />}
                        </IconButton>
                    </Tooltip>
                    <Button size="small" variant="outlined" onClick={switchTempScale} aria-label={`Change temperature unit, currently ${tempScale}`}>
                        {tempScale === "K" ? "K" : `°${tempScale}`}
                    </Button>
                </Box>
            </div>
            <HelpModal open={isHelpOpen} onClose={() => setIsHelpOpen(false)} />
        </header>
    );
};
