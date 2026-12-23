import React from "react";
import LocalMusic from "@/pages/localMusic";
import CupertinoLibrary from "@/pages/themes/cupertino/library";
import OrbitLibrary from "@/pages/themes/orbit/library";
import PalaceLibrary from "@/pages/themes/palace/library";
import PaperLibrary from "@/pages/themes/paper/library";
import DiscLibrary from "@/pages/themes/disc/library";
import PodLibrary from "@/pages/themes/pod/library";
import FolioLibrary from "@/pages/themes/folio/library";
import Theme from "@/core/theme";

export default function Library() {
    const theme = Theme.useTheme();
    if (theme.id === "after-hours-orbit") {
        return <OrbitLibrary />;
    }
    if (theme.id === "picture-palace") {
        return <PalaceLibrary />;
    }
    if (theme.id === "paper-record-store") {
        return <PaperLibrary />;
    }
    if (theme.id === "al-disc") {
        return <DiscLibrary />;
    }
    if (theme.id === "al-pod") {
        return <PodLibrary />;
    }
    if (theme.id === "al-folio") {
        return <FolioLibrary />;
    }
    return theme.id === "cupertino-records" ? (
        <CupertinoLibrary />
    ) : (
        <LocalMusic />
    );
}