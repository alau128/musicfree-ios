export interface IPlayerHeroRect {
    x: number;
    y: number;
    width: number;
    height: number;
}

let origin: { rect: IPlayerHeroRect; at: number } | null = null;

export function setPlayerHeroOrigin(rect: IPlayerHeroRect) {
    origin = { rect, at: Date.now() };
}

export function takePlayerHeroOrigin(): IPlayerHeroRect | null {
    if (!origin) {
        return null;
    }
    const fresh = Date.now() - origin.at < 1600;
    const rect = origin.rect;
    origin = null;
    return fresh ? rect : null;
}