// src/features/admin/components/shared/AdminRoleBadge.tsx
import { userRole } from '@/config';
import { getRoleTitle } from '@components/profile/utils/getRoleTitle';
import { getRoleBadgeClasses } from '../../utils/adminFormatters';

export interface AdminRoleBadgeProps {
    role?: number | null;
    className?: string;
}

export default function AdminRoleBadge({ role, className = '' }: AdminRoleBadgeProps) {
    if (role == null || role <= userRole.User) return null;

    return (
        <span
            className={`px-[4px] py-[1px] text-[9px] font-bold border rounded-[2px] uppercase ${getRoleBadgeClasses(
                role
            )} ${className}`}
        >
            {getRoleTitle(role)}
        </span>
    );
}