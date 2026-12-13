import { useState, useEffect, useCallback } from 'react';

export interface ClientSettings {
    autoplayAnimatedStickers: boolean;
    maxConcurrentAnimatedStickers: number; // 0 = без ліміту
    playStickerOnHover: boolean;
}

export const CLIENT_SETTINGS_STORAGE_KEY = 'tetrone_client_settings';
const CLIENT_SETTINGS_EVENT = 'tetrone:client-settings-updated';

export const DEFAULT_CLIENT_SETTINGS: ClientSettings = {
    autoplayAnimatedStickers: true,
    maxConcurrentAnimatedStickers: 12,
    playStickerOnHover: true,
};

export function readClientSettings(): ClientSettings {
    if (typeof window === 'undefined') {
        return DEFAULT_CLIENT_SETTINGS;
    }

    try {
        const raw = window.localStorage.getItem(CLIENT_SETTINGS_STORAGE_KEY);
        if (!raw) return DEFAULT_CLIENT_SETTINGS;

        const parsed = JSON.parse(raw) as Partial<ClientSettings>;
        const rawMax = Number(parsed.maxConcurrentAnimatedStickers);

        return {
            autoplayAnimatedStickers:
                typeof parsed.autoplayAnimatedStickers === 'boolean'
                    ? parsed.autoplayAnimatedStickers
                    : DEFAULT_CLIENT_SETTINGS.autoplayAnimatedStickers,
            maxConcurrentAnimatedStickers:
                Number.isFinite(rawMax) && rawMax >= 0
                    ? Math.min(200, Math.floor(rawMax))
                    : DEFAULT_CLIENT_SETTINGS.maxConcurrentAnimatedStickers,
            playStickerOnHover:
                typeof parsed.playStickerOnHover === 'boolean'
                    ? parsed.playStickerOnHover
                    : DEFAULT_CLIENT_SETTINGS.playStickerOnHover,
        };
    } catch {
        return DEFAULT_CLIENT_SETTINGS;
    }
}

export function writeClientSettings(patch: Partial<ClientSettings>): ClientSettings {
    const next = { ...readClientSettings(), ...patch };

    if (typeof window !== 'undefined') {
        try {
            window.localStorage.setItem(CLIENT_SETTINGS_STORAGE_KEY, JSON.stringify(next));
            window.dispatchEvent(new CustomEvent(CLIENT_SETTINGS_EVENT, { detail: next }));
        } catch {
            // ignore quota errors
        }
    }

    return next;
}

export function useClientSettings() {
    const [settings, setSettings] = useState<ClientSettings>(() => readClientSettings());

    useEffect(() => {
        const sync = () => setSettings(readClientSettings());

        const handleStorage = (e: StorageEvent) => {
            if (e.key === CLIENT_SETTINGS_STORAGE_KEY) {
                sync();
            }
        };

        window.addEventListener(CLIENT_SETTINGS_EVENT, sync);
        window.addEventListener('storage', handleStorage);

        return () => {
            window.removeEventListener(CLIENT_SETTINGS_EVENT, sync);
            window.removeEventListener('storage', handleStorage);
        };
    }, []);

    const updateSettings = useCallback((patch: Partial<ClientSettings>) => {
        const next = writeClientSettings(patch);
        setSettings(next);
    }, []);

    const resetSettings = useCallback(() => {
        const next = writeClientSettings(DEFAULT_CLIENT_SETTINGS);
        setSettings(next);
    }, []);

    return {
        settings,
        updateSettings,
        resetSettings,
    };
}