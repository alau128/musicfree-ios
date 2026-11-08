/** 播放器 seek 参数归一化 (纯函数, 便于单测) */

/** 把任意输入限制到 [0, 1]; NaN / Infinity 归零 */
export function clampRatio(ratio: number) {
    if (!Number.isFinite(ratio)) {
        return 0;
    }
    return Math.max(0, Math.min(1, ratio));
}

/** 比例 → 秒; duration 非法或 <= 0 时返回 null (调用方据此跳过 seek) */
export function secondsFromRatio(duration: number, ratio: number) {
    if (!Number.isFinite(duration) || duration <= 0) {
        return null;
    }
    return duration * clampRatio(ratio);
}

/** 秒 → 合法 seek 目标; duration 非法或 <= 0 时返回 null */
export function clampSeekSeconds(duration: number, seconds: number) {
    if (!Number.isFinite(duration) || duration <= 0) {
        return null;
    }
    if (!Number.isFinite(seconds)) {
        return 0;
    }
    return Math.max(0, Math.min(duration, seconds));
}