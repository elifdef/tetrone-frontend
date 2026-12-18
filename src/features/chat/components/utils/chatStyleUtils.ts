import type { CSSProperties } from 'react';

const GRADIENT_COLOR_REGEX = /gradient\(/i;

export function isGradientColor(color: string | null | undefined): boolean {
    return typeof color === 'string' && GRADIENT_COLOR_REGEX.test(color);
}

export function getUsernameTextStyle(
    color: string | null | undefined
): CSSProperties | undefined {
    if (!color) return undefined;

    if (isGradientColor(color)) {
        return {
            backgroundImage: color,
            WebkitBackgroundClip: 'text',
            backgroundClip: 'text',
            color: 'transparent',
        };
    }

    return { color };
}

export function getUsernameAccentColor(
    color: string | null | undefined,
    fallback = 'var(--theme-link)'
): string {
    if (!color || isGradientColor(color)) return fallback;
    return color;
}

export function isSafeExternalUrl(url: string | null | undefined): boolean {
    if (!url || typeof url !== 'string') return false;
    const trimmed = url.trim();
    if (!trimmed) return false;
    if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;

    try {
        const parsed = new URL(trimmed);
        return parsed.protocol === 'http:' || parsed.protocol === 'https:';
    } catch {
        return false;
    }
}