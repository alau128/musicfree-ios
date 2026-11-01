import React from "react";
import { View } from "react-native";
import AlbumCover from "./albumCover";
import Lyric from "./lyric";
import useOrientation from "@/hooks/useOrientation";
import globalStyle from "@/constants/globalStyle";

export type MusicDetailTab = "album" | "lyric";

interface IContentProps {
    tab: MusicDetailTab;
    onChangeTab: (tab: MusicDetailTab) => void;
}

export default function Content(props: IContentProps) {
    const { tab, onChangeTab } = props;
    const orientation = useOrientation();
    const showAlbumCover = tab === "album" || orientation === "horizontal";

    const onTurnPageClick = () => {
        if (orientation === "horizontal") {
            return;
        }
        onChangeTab(tab === "album" ? "lyric" : "album");
    };

    return (
        <View style={globalStyle.fwflex1}>
            {showAlbumCover ? (
                <AlbumCover onTurnPageClick={onTurnPageClick} />
            ) : (
                <Lyric onTurnPageClick={onTurnPageClick} />
            )}
        </View>
    );
}
