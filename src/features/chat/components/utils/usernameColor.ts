import type { CSSProperties } from 'react';

export function isGradientColor(color: string | null | undefined): boolean {
    if (!color) return false;
    return /gradient\(/i.test(color);
}

export function getUsernameColorStyle(color: string | null | undefined): CSSProperties | undefined {
    if (!color) return undefined;
    if (isGradientColor(color)) {
        return {
            backgroundImage: color,
            WebkitBackgroundClip: 'text',
            backgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            color: 'transparent',
        };
    }
    return { color };
}

export function getUsernameBorderColor(color: string | null | undefined): string {
    if (!color || isGradientColor(color)) {
        return 'var(--theme-link)';
    }
    return color;
}