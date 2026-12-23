import { NativeModule, NativeModules, Platform } from "react-native";

interface IPodSound extends NativeModule {
    playTick: (volume: number) => void;
}

const NativePodSound =
    Platform.OS === "android"
        ? (NativeModules.PodSound as IPodSound | undefined)
        : undefined;

export const isPodSoundAvailable = !!NativePodSound;

/**
 * 播放滚轮过格「嗒」声（SoundPool，44ms 样本）。
 * 只在滚轮过格回调里调用；按键 / 普通按钮 / 列表 / 打字全部不出声。
 */
export function playPodWheelTick(volume = 0.65) {
    if (!NativePodSound?.playTick) {
        return;
    }
    try {
        NativePodSound.playTick(volume);
    } catch {}
}