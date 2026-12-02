import { useCallback, useMemo } from "react";
import { showPanel } from "@/components/panels/usePanel";
import MusicSheet, { useFavorite } from "@/core/musicSheet";
import TrackPlayer, {
    useCurrentMusic,
    useMusicQuality,
    useMusicState,
    usePlayList,
    useProgress,
    useRepeatMode,
} from "@/core/trackPlayer";
import LocalMusicSheet from "@/core/localMusicSheet";
import downloader from "@/core/downloader";
import PersistStatus from "@/utils/persistStatus";
import {
    useCurrentLyricItem,
    useLyricState,
} from "@/core/lyricManager";
import { musicIsPaused } from "@/utils/trackUtils";
import repeatModeConst, {
    MusicRepeatMode,
} from "@/constants/repeatModeConst";
import Toast from "@/utils/toast";
import { navigationRef } from "@/core/router/navigationRef";
import { useThemeSpec } from "../themeSpec";
import { clampSeekSeconds, secondsFromRatio } from "./playerMath";
import { openPlayRatePanel } from "./playerActions";

const QUALITY_LABEL: Record<string, string> = {
    low: "低",
    standard: "标准",
    high: "高",
    super: "超高",
    master: "母带",
};

export interface IPlayerController {
    track: IMusic.IMusicItem | null;
    paused: boolean;
    duration: number;
    position: number;
    percent: number;
    queue: IMusic.IMusicItem[];
    queueLength: number;
    repeat: {
        mode: MusicRepeatMode;
        text: string;
        icon: any;
    };
    rate: {
        value: number;
        label: string;
    };
    quality: {
        value: string;
        label: string;
    };
    favorite: boolean;
    downloaded: boolean;
    lyrics: Array<ILyric.IParsedLrcItem & { translation?: string }>;
    lyricsLoading: boolean;
    currentLyric: { index: number } | null;
    actions: {
        close: () => void;
        toggle: () => Promise<void>;
        prev: () => void;
        next: () => void;
        seekRatio: (ratio: number) => void;
        seekTo: (seconds: number) => void;
        cycleRepeat: () => void;
        toggleFavorite: () => void;
        openQuality: () => void;
        openRate: () => void;
        openQueue: () => void;
        openMore: () => void;
        download: () => void;
    };
}

export function usePlayerController(): IPlayerController {
    const spec = useThemeSpec();
    const track = useCurrentMusic();
    const state = useMusicState();
    const progress = useProgress(500);
    const queue = usePlayList();
    const repeatMode = useRepeatMode();
    const favorite = useFavorite(track);
    const qualityKey = useMusicQuality();
    const downloaded = LocalMusicSheet.useIsLocal(track);
    const rate = PersistStatus.useValue("music.rate", 100);
    const lyricState = useLyricState();
    const currentLyric = useCurrentLyricItem();

    const paused = musicIsPaused(state);
    const duration = progress?.duration ?? 0;
    const position = progress?.position ?? 0;
    const percent =
        duration > 0 ? Math.min(100, (100 * position) / duration) : 0;
    const repeat =
        repeatModeConst[repeatMode] ??
        repeatModeConst[MusicRepeatMode.QUEUE];
    const lyrics = useMemo(() => lyricState.lyrics ?? [], [lyricState]);
    const rateLabel = `${(Number(rate) / 100).toFixed(1)}x`;
    const qualityLabel =
        QUALITY_LABEL[qualityKey] ?? qualityKey ?? "标准";

    const toggle = useCallback(async () => {
        if (!track) {
            return;
        }
        if (paused) {
            await TrackPlayer.play();
        } else {
            await TrackPlayer.pause();
        }
    }, [paused, track]);

    const prev = useCallback(() => {
        TrackPlayer.skipToPrevious();
    }, []);

    const next = useCallback(() => {
        TrackPlayer.skipToNext();
    }, []);

    const seekRatio = useCallback(
        (ratio: number) => {
            const seconds = secondsFromRatio(duration, ratio);
            if (seconds === null) {
                return;
            }
            TrackPlayer.seekTo(seconds);
        },
        [duration],
    );

    const seekTo = useCallback(
        (seconds: number) => {
            const target = clampSeekSeconds(duration, seconds);
            if (target === null) {
                return;
            }
            TrackPlayer.seekTo(target);
        },
        [duration],
    );

    const cycleRepeat = useCallback(() => {
        TrackPlayer.toggleRepeatMode();
    }, []);

    const toggleFavorite = useCallback(() => {
        if (!track) {
            return;
        }
        if (favorite) {
            MusicSheet.removeMusic(MusicSheet.defaultSheet.id, track);
        } else {
            MusicSheet.addMusic(MusicSheet.defaultSheet.id, track);
        }
    }, [favorite, track]);

    const openQuality = useCallback(() => {
        if (!track) {
            return;
        }
        showPanel("MusicQuality", {
            musicItem: track,
            async onQualityPress(quality: IMusic.IQualityKey) {
                const changed = await TrackPlayer.changeQuality(quality);
                if (!changed) {
                    Toast.warn("当前音乐不支持该音质");
                }
            },
        });
    }, [track]);

    const openRate = useCallback(() => {
        openPlayRatePanel();
    }, []);

    const download = useCallback(() => {
        if (!track || downloaded) {
            return;
        }
        if (spec.player.downloadMode === "chooser") {
            showPanel("MusicQuality", {
                type: "download",
                musicItem: track,
                async onQualityPress(quality: IMusic.IQualityKey) {
                    downloader.download(track, quality);
                },
            });
            return;
        }
        downloader.download(track);
    }, [downloaded, spec.player.downloadMode, track]);

    const openQueue = useCallback(() => {
        showPanel("PlayList");
    }, []);

    const openMore = useCallback(() => {
        if (!track) {
            return;
        }
        showPanel("MusicItemOptions", {
            musicItem: track,
        });
    }, [track]);

    const close = useCallback(() => {
        if (navigationRef.isReady()) {
            navigationRef.goBack();
        }
    }, []);

    return {
        track,
        paused,
        duration,
        position,
        percent,
        queue,
        queueLength: queue.length,
        repeat: {
            mode: repeatMode,
            text: repeat.text,
            icon: repeat.icon,
        },
        rate: {
            value: Number(rate),
            label: rateLabel,
        },
        quality: {
            value: qualityKey,
            label: qualityLabel,
        },
        favorite,
        downloaded,
        lyrics,
        lyricsLoading: lyricState.loading,
        currentLyric,
        actions: {
            close,
            toggle,
            prev,
            next,
            seekRatio,
            seekTo,
            cycleRepeat,
            toggleFavorite,
            openQuality,
            openRate,
            openQueue,
            openMore,
            download,
        },
    };
}