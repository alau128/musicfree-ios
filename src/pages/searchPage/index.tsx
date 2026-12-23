import React, { useEffect } from "react";
import { StyleSheet, View } from "react-native";
import NavBar from "./components/navBar";
import { useAtom, useSetAtom } from "jotai";
import {
    PageStatus,
    initSearchResults,
    pageStatusAtom,
    queryAtom,
    searchResultsAtom,
} from "./store/atoms";
import HistoryPanel from "./components/historyPanel";
import ResultPanel from "./components/resultPanel";
import MusicBar from "@/components/musicBar";
import Loading from "@/components/base/loading";
import { SafeAreaView } from "react-native-safe-area-context";
import StatusBar from "@/components/base/statusBar";
import NoPlugin from "../../components/base/noPlugin";
import { useI18N } from "@/core/i18n";
import Theme from "@/core/theme";
import CupertinoSearch from "@/pages/themes/cupertino/search";
import OrbitSearch from "@/pages/themes/orbit/search";
import PalaceSearch from "@/pages/themes/palace/search";
import PaperSearch from "@/pages/themes/paper/search";
import DiscSearch from "@/pages/themes/disc/search";
import PodSearch from "@/pages/themes/pod/search";
import FolioSearch from "@/pages/themes/folio/search";

export default function SearchPage() {
    const theme = Theme.useTheme();
    if (theme.id === "cupertino-records") {
        return <CupertinoSearch />;
    }
    if (theme.id === "after-hours-orbit") {
        return <OrbitSearch />;
    }
    if (theme.id === "picture-palace") {
        return <PalaceSearch />;
    }
    if (theme.id === "paper-record-store") {
        return <PaperSearch />;
    }
    if (theme.id === "al-disc") {
        return <DiscSearch />;
    }
    if (theme.id === "al-pod") {
        return <PodSearch />;
    }
    if (theme.id === "al-folio") {
        return <FolioSearch />;
    }
    return <MonoSearchPage />;
}

function MonoSearchPage() {
    const [pageStatus, setPageStatus] = useAtom(pageStatusAtom);
    const setQuery = useSetAtom(queryAtom);
    const setSearchResultsState = useSetAtom(searchResultsAtom);
    const { t } = useI18N();

    useEffect(() => {
        setSearchResultsState(initSearchResults);
        return () => {
            setPageStatus(PageStatus.EDITING);
            setQuery("");
        };
    }, []);

    return (
        <SafeAreaView edges={["bottom", "top"]} style={style.wrapper}>
            <StatusBar />
            <NavBar />
            <SafeAreaView edges={["left", "right"]} style={style.wrapper}>
                <View style={style.flex1}>
                    {pageStatus === PageStatus.EDITING && <HistoryPanel />}
                    {pageStatus === PageStatus.SEARCHING && <Loading />}
                    {pageStatus === PageStatus.RESULT && <ResultPanel />}
                    {pageStatus === PageStatus.NO_PLUGIN && (
                        <NoPlugin notSupportType={t("common.search")} />
                    )}
                </View>
            </SafeAreaView>
            <MusicBar />
        </SafeAreaView>
    );
}

const style = StyleSheet.create({
    wrapper: {
        width: "100%",
        flex: 1,
    },
    flex1: {
        flex: 1,
    },
});
