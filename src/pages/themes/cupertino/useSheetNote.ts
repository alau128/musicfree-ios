import { useEffect, useMemo, useState } from "react";
import getOrCreateMMKV from "@/utils/getOrCreateMMKV";
import { parseFirstJsonObject } from "@/utils/aiJsonParse";
import { isModelInstalled } from "@/core/model/modelManager";
import {
    initLocalLlama,
    localCompletion,
} from "@/pages/aiChat/llamaService";

const store = getOrCreateMMKV("ai.SheetNote");

const NOTE_SCHEMA = {
    type: "object",
    properties: {
        note: { type: "string" },
    },
    required: ["note"],
};

function buildSignature(sheet: IMusic.IMusicSheetItem) {
    const list = sheet.musicList ?? [];
    const tracks = list
        .slice(0, 30)
        .map(item => `${item.title}/${item.artist ?? ""}`)
        .join("|");
    return `${sheet.title ?? ""}#${list.length}#${tracks}`;
}

function fallbackNote(sheet: IMusic.IMusicSheetItem) {
    const list = sheet.musicList ?? [];
    const artists = Array.from(
        new Set(list.map(item => item.artist).filter(Boolean)),
    );
    if (artists.length >= 3) {
        return `把 ${artists[0]}、${artists[1]} 和 ${artists[2]} 放在一起，像一张适合慢慢听完的合辑。`;
    }
    if (sheet.description) {
        return sheet.description;
    }
    return `把「${sheet.title || "这张歌单"}」留在一个不赶时间的时刻。`;
}

function readCached(sheetId: string, signature: string) {
    try {
        const raw = store.getString(`note.${sheetId}`);
        if (!raw) {
            return null;
        }
        const parsed = JSON.parse(raw);
        if (parsed?.sig === signature && typeof parsed.note === "string") {
            return parsed.note;
        }
    } catch {}
    return null;
}

function writeCached(sheetId: string, signature: string, note: string) {
    try {
        store.set(
            `note.${sheetId}`,
            JSON.stringify({ sig: signature, note }),
        );
    } catch {}
}

function cleanNote(raw?: string | null) {
    if (!raw) {
        return null;
    }
    const text = raw.replace(/\s+/g, " ").trim().replace(/^["“]|["”]$/g, "");
    return text.length > 4 ? text : null;
}

function buildPrompt(sheet: IMusic.IMusicSheetItem) {
    const list = sheet.musicList ?? [];
    const tracks = list
        .slice(0, 24)
        .map(item => `${item.title} - ${item.artist ?? "未知"}`)
        .join("；");
    return {
        system:
            "你是 ALmusic 的唱片店员 AL。用简洁、有画面感的中文，为一张歌单写一段 40 到 70 字的推荐语。不要罗列歌曲，不要夸张营销，像在店里随口介绍。只输出 JSON。",
        user: `歌单名：${sheet.title || "未命名歌单"}\n曲目数量：${list.length}\n曲目：${tracks}`,
    };
}

export function useSheetNote(sheet: IMusic.IMusicSheetItem) {
    const signature = useMemo(() => buildSignature(sheet), [sheet]);
    const [note, setNote] = useState(
        () =>
            readCached(sheet.id, buildSignature(sheet)) ??
            fallbackNote(sheet),
    );
    const [pending, setPending] = useState(false);

    useEffect(() => {
        const cached = readCached(sheet.id, signature);
        if (cached) {
            setNote(cached);
            setPending(false);
            return;
        }

        setNote(fallbackNote(sheet));
        const list = sheet.musicList ?? [];
        if (!list.length || !isModelInstalled()) {
            setPending(false);
            return;
        }

        let cancelled = false;
        setPending(true);
        const timer = setTimeout(async () => {
            try {
                const ready = await initLocalLlama();
                if (!ready || cancelled) {
                    return;
                }
                const prompt = buildPrompt(sheet);
                const { fullText } = await localCompletion(
                    [
                        { role: "system", content: prompt.system },
                        { role: "user", content: prompt.user },
                    ],
                    {
                        schema: NOTE_SCHEMA,
                        maxTokens: 128,
                        temperature: 0.7,
                    },
                );
                const parsed = parseFirstJsonObject<{ note?: string }>(
                    fullText,
                );
                const text = cleanNote(parsed?.note);
                if (text && !cancelled) {
                    setNote(text);
                    writeCached(sheet.id, signature, text);
                }
            } catch {
            } finally {
                if (!cancelled) {
                    setPending(false);
                }
            }
        }, 900);

        return () => {
            cancelled = true;
            clearTimeout(timer);
        };
    }, [sheet, signature]);

    return { note, pending };
}