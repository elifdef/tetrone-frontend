// src/features/admin/components/shared/AdminStatCards.tsx
export interface AdminStatCardItem {
    label: string;
    value: string | number;
    valueClassName?: string;
}

export interface AdminStatCardsProps {
    items: AdminStatCardItem[];
    gridClassName?: string;
}

export default function AdminStatCards({
    items,
    gridClassName = 'flex flex-wrap gap-[10px] mb-[15px]',
}: AdminStatCardsProps) {
    return (
        <div className={gridClassName}>
            {items.map((item, idx) => (
                <div
                    key={idx}
                    className="flex-1 min-w-[120px] bg-bg-box border border-border p-[10px] text-center !rounded-none"
                >
                    <div className="text-[10px] text-text-muted font-bold uppercase mb-[5px]">
                        {item.label}
                    </div>
                    <div className={`text-[18px] font-bold ${item.valueClassName ?? 'text-theme-link'}`}>
                        {item.value}
                    </div>
                </div>
            ))}
        </div>
    );
}