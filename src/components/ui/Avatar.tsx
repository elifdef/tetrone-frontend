import type { ImgHTMLAttributes } from 'react';
import {
    avatar,
    type AvatarEntityInput,
    type AvatarEntityType,
} from '@/utils/avatar';

export interface AvatarProps extends ImgHTMLAttributes<HTMLImageElement> {
    user?: AvatarEntityInput;
    entity?: AvatarEntityInput;
    type?: AvatarEntityType;
}

const resolveAltText = (target: AvatarEntityInput): string => {
    if (!target) return '';
    if ('name' in target && typeof target.name === 'string' && target.name.trim() !== '') {
        return target.name;
    }
    if (typeof target.username === 'string') {
        return target.username;
    }
    return '';
};

export default function Avatar({
    user,
    entity,
    type = 'user',
    alt,
    ...props
}: AvatarProps) {
    const target = entity ?? user;

    return (
        <img
            src={avatar(target, type)}
            alt={alt ?? resolveAltText(target)}
            {...props}
        />
    );
}