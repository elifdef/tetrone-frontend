import type { ReactNode } from 'react';
import Skeleton, { SkeletonTheme, type SkeletonProps } from 'react-loading-skeleton';
import 'react-loading-skeleton/dist/skeleton.css';

export function TetroneSkeletonTheme({ children }: { children: ReactNode }) {
    return (
        <SkeletonTheme
            baseColor="var(--skeleton-base, #e8edf2)"
            highlightColor="var(--skeleton-highlight, #f5f7fa)"
            borderRadius={0}
        >
            {children}
        </SkeletonTheme>
    );
}

export function SkeletonBox(props: SkeletonProps) {
    return <Skeleton {...props} />;
}

export function SkeletonNoiseOverlay({ className = '' }: { className?: string }) {
    return (
        <div
            aria-hidden="true"
            className={`absolute -inset-[16px] pointer-events-none mix-blend-overlay tetrone-skeleton-noise ${className}`}
        />
    );
}

/** Скелетон одного поста (ідентична геометрія до PostItem) */
export function PostSkeleton({ withMedia = false }: { withMedia?: boolean }) {
    return (
        <TetroneSkeletonTheme>
            <div className="mt-[10px] first:border-t-0 first:pt-[5px] max-md:mx-[-10px] max-md:border-x-0">
                <div className="flex flex-col pt-[5px]">
                    <div className="border-t border-border pt-[5px] flex items-start max-md:px-[10px] max-md:items-center">
                        <div className="shrink-0 mr-[10px]">
                            <Skeleton width={50} height={50} />
                        </div>
                        <div className="flex flex-col gap-[4px] flex-1 min-w-0">
                            <Skeleton width={145} height={12} />
                            <Skeleton width={85} height={10} />
                        </div>
                    </div>
                </div>

                <div className="text-[11px] leading-[1.4] pl-[60px] mt-[5px] mb-[5px] max-md:pl-[10px] max-md:mt-[10px]">
                    <div className="flex flex-col gap-[5px] mb-[8px]">
                        <Skeleton width="88%" height={11} />
                        <Skeleton width="74%" height={11} />
                        {!withMedia && <Skeleton width="46%" height={11} />}
                    </div>

                    {withMedia && (
                        <div className="relative w-full h-[220px] border border-border overflow-hidden mt-[8px]">
                            <Skeleton
                                height="100%"
                                width="100%"
                                containerClassName="block w-full h-full leading-none"
                            />
                            <SkeletonNoiseOverlay />
                        </div>
                    )}
                </div>

                <div className="flex flex-col pb-[10px] px-[15px] pl-[60px] mt-0 max-md:px-[10px] opacity-55 pointer-events-none select-none">
                    <div className="flex gap-[15px] items-center pt-[10px] flex-wrap relative w-full">
                        <Skeleton width={40} height={14} />
                        <Skeleton width={40} height={14} />
                        <Skeleton width={40} height={14} />
                    </div>
                </div>
            </div>
        </TetroneSkeletonTheme>
    );
}

/** Список постів для стрічки та стіни */
export function FeedSkeleton({ count = 3 }: { count?: number }) {
    return (
        <div className="flex flex-col w-full">
            {Array.from({ length: count }).map((_, idx) => (
                <PostSkeleton key={idx} withMedia={idx === 0} />
            ))}
        </div>
    );
}

/** Скелетон коментаря */
export function CommentSkeleton({ indented = false }: { indented?: boolean }) {
    return (
        <TetroneSkeletonTheme>
            <div
                className={`flex items-start gap-[10px] py-[8px] border-b border-border last:border-b-0 ${
                    indented ? 'ml-[36px]' : ''
                }`}
            >
                <div className="shrink-0">
                    <Skeleton width={32} height={32} />
                </div>
                <div className="flex flex-col gap-[4px] flex-1 min-w-0">
                    <div className="flex items-center gap-[8px]">
                        <Skeleton width={110} height={11} />
                        <Skeleton width={60} height={9} />
                    </div>
                    <Skeleton width="82%" height={11} />
                    <Skeleton width="48%" height={11} />
                </div>
            </div>
        </TetroneSkeletonTheme>
    );
}

export function CommentListSkeleton({ count = 3 }: { count?: number }) {
    return (
        <div className="flex flex-col w-full mt-[8px]">
            {Array.from({ length: count }).map((_, idx) => (
                <CommentSkeleton key={idx} indented={idx === 2} />
            ))}
        </div>
    );
}

/** Універсальний рядок (користувач / сповіщення / запис списку) */
export function ListRowSkeleton({ withAction = true }: { withAction?: boolean }) {
    return (
        <TetroneSkeletonTheme>
            <div className="flex items-center justify-between gap-[10px] p-[10px] bg-bg-box border border-border">
                <div className="flex items-center gap-[10px] flex-1 min-w-0">
                    <Skeleton width={40} height={40} className="shrink-0" />
                    <div className="flex flex-col gap-[5px] flex-1 min-w-0">
                        <Skeleton width="42%" height={12} />
                        <Skeleton width="68%" height={10} />
                    </div>
                </div>
                {withAction && <Skeleton width={76} height={24} className="shrink-0" />}
            </div>
        </TetroneSkeletonTheme>
    );
}

export function DefaultListSkeleton({ count = 4 }: { count?: number }) {
    return (
        <div className="flex flex-col gap-[8px] w-full mt-[10px]">
            {Array.from({ length: count }).map((_, idx) => (
                <ListRowSkeleton key={idx} />
            ))}
        </div>
    );
}

/** 1. Глобальний каркас застосунку (App Shell: сайдбари + стрічка) */
export function AppShellSkeleton() {
    return (
        <TetroneSkeletonTheme>
            {/* Мобільна шапка */}
            <div className="hidden max-md:flex max-md:items-center max-md:justify-between max-md:fixed max-md:top-0 max-md:left-0 max-md:w-full max-md:h-[45px] max-md:bg-bg-box max-md:border-b max-md:border-border max-md:z-[1999] max-md:px-[12px] max-md:box-border">
                <Skeleton width={22} height={18} />
                <Skeleton width={85} height={16} />
                <Skeleton width={26} height={26} />
            </div>

            <div className="flex justify-center w-full max-w-[1536px] mx-auto gap-5 px-[15px] box-border min-h-screen overflow-x-clip max-md:flex-col max-md:p-0">
                {/* Лівий сайдбар */}
                <aside className="w-[10%] min-w-[170px] max-lg:w-[210px] shrink-0 py-[15px] sticky top-4 h-screen box-border flex flex-col bg-[var(--theme-bg-page)] max-md:hidden">
                    <div className="mb-[25px] pl-[10px]">
                        <Skeleton width={105} height={22} />
                    </div>
                    <div className="flex flex-col gap-[6px] px-[10px]">
                        {Array.from({ length: 8 }).map((_, idx) => (
                            <Skeleton key={idx} width={idx % 2 === 0 ? '82%' : '68%'} height={22} />
                        ))}
                    </div>
                    <div className="mt-auto pt-[10px] border-t border-dashed border-border px-[10px] flex items-center gap-[6px]">
                        <Skeleton width={24} height={24} />
                        <Skeleton width={80} height={12} />
                    </div>
                </aside>

                {/* Основний контент */}
                <main className="flex-1 min-w-0 max-w-[860px] pt-[15px] max-md:w-full max-md:max-w-none max-md:pt-[60px] max-md:px-[10px] max-md:pb-[10px] max-md:box-border">
                    <div className="flex gap-[8px] border-b border-border pb-[8px] mb-[15px]">
                        <Skeleton width={95} height={24} />
                        <Skeleton width={110} height={24} />
                    </div>
                    <div className="bg-bg-box border border-border p-[15px] mb-[10px]">
                        <Skeleton width="100%" height={54} />
                    </div>
                    <FeedSkeleton count={3} />
                </main>

                {/* Правий сайдбар (плеєр) */}
                <aside className="w-[280px] shrink-0 sticky top-[15px] h-max flex flex-col gap-[15px] max-lg:hidden">
                    <div className="bg-bg-box border border-border p-[10px]">
                        <div className="flex items-center gap-[8px] mb-[8px]">
                            <Skeleton width={32} height={32} />
                            <div className="flex-1 flex flex-col gap-[4px]">
                                <Skeleton width="75%" height={11} />
                                <Skeleton width="45%" height={9} />
                            </div>
                        </div>
                        <Skeleton width="100%" height={6} />
                    </div>
                </aside>
            </div>
        </TetroneSkeletonTheme>
    );
}

/** 2. Каркас профілю або простору (EntityResolverPage) */
export function EntityProfileSkeleton() {
    return (
        <TetroneSkeletonTheme>
            <div className="flex flex-col gap-[15px] w-full max-w-[800px] mx-auto">
                <div className="bg-bg-box border border-border overflow-hidden">
                    <div className="relative h-[150px] w-full border-b border-border overflow-hidden">
                        <Skeleton height="100%" width="100%" containerClassName="block w-full h-full leading-none" />
                        <SkeletonNoiseOverlay />
                    </div>
                    <div className="p-[15px] flex gap-[15px] items-start max-md:flex-col">
                        <div className="-mt-[45px] shrink-0 border-2 border-bg-box bg-bg-box">
                            <Skeleton width={96} height={96} />
                        </div>
                        <div className="flex-1 min-w-0 flex flex-col gap-[6px] w-full">
                            <div className="flex items-center justify-between gap-[10px] flex-wrap">
                                <Skeleton width={180} height={16} />
                                <div className="flex gap-[6px]">
                                    <Skeleton width={90} height={24} />
                                    <Skeleton width={80} height={24} />
                                </div>
                            </div>
                            <Skeleton width={110} height={11} />
                            <Skeleton width="72%" height={11} />
                        </div>
                    </div>
                </div>

                <div className="bg-bg-box border border-border p-[15px] max-md:mx-[-10px] max-md:border-x-0">
                    <div className="flex justify-between items-center pb-[10px] mb-[10px] border-b border-border">
                        <Skeleton width={120} height={13} />
                        <Skeleton width={70} height={12} />
                    </div>
                    <FeedSkeleton count={2} />
                </div>
            </div>
        </TetroneSkeletonTheme>
    );
}

/** 3. Список друзів (FriendsPage) */
export function FriendsListSkeleton({ count = 6 }: { count?: number }) {
    return (
        <TetroneSkeletonTheme>
            <div className="flex flex-col bg-bg-box border border-border divide-y divide-border">
                {Array.from({ length: count }).map((_, idx) => (
                    <div key={idx} className="flex items-center justify-between gap-[12px] p-[10px]">
                        <div className="flex items-center gap-[10px] flex-1 min-w-0">
                            <Skeleton width={50} height={50} className="shrink-0" />
                            <div className="flex flex-col gap-[5px] flex-1 min-w-0">
                                <Skeleton width={150} height={12} />
                                <Skeleton width={95} height={10} />
                                <Skeleton width={120} height={10} />
                            </div>
                        </div>
                        <div className="flex flex-col gap-[4px] shrink-0">
                            <Skeleton width={96} height={22} />
                            <Skeleton width={96} height={22} />
                        </div>
                    </div>
                ))}
            </div>
        </TetroneSkeletonTheme>
    );
}

/** 4. Список просторів (SpacesPage) */
export function SpacesListSkeleton({ count = 5 }: { count?: number }) {
    return (
        <TetroneSkeletonTheme>
            <div className="flex flex-col gap-[8px]">
                {Array.from({ length: count }).map((_, idx) => (
                    <div
                        key={idx}
                        className="flex items-start bg-bg-box border border-border p-[10px] gap-[12px] max-md:flex-col max-md:items-center max-md:text-center"
                    >
                        <div className="shrink-0 p-[2px] bg-bg-page border border-border">
                            <Skeleton width={75} height={75} containerClassName="block leading-none" />
                        </div>

                        <div className="flex-1 min-w-0 flex flex-col gap-[6px] max-md:items-center max-md:w-full">
                            <div className="flex items-center gap-[6px] flex-wrap max-md:justify-center">
                                <Skeleton width={150} height={13} />
                                <Skeleton width={82} height={10} />
                            </div>

                            <div className="flex items-center gap-[8px] max-md:justify-center">
                                <Skeleton width={75} height={10} />
                                <Skeleton width={95} height={10} />
                            </div>

                            <div className="flex items-center gap-[8px] max-md:justify-center">
                                <Skeleton width={75} height={10} />
                                <Skeleton width={85} height={10} />
                            </div>

                            {idx % 2 === 0 && (
                                <div className="flex items-center gap-[8px] max-md:justify-center">
                                    <Skeleton width={75} height={10} />
                                    <Skeleton width={70} height={10} />
                                </div>
                            )}
                        </div>

                        <div className="w-[160px] shrink-0 flex flex-col gap-[6px] border-l border-border pl-[10px] max-md:w-full max-md:border-l-0 max-md:border-t max-md:pl-0 max-md:pt-[8px] max-md:flex-row max-md:justify-center max-md:gap-[12px]">
                            <Skeleton width={110} height={14} />
                            <Skeleton width={90} height={14} />
                        </div>
                    </div>
                ))}
            </div>
        </TetroneSkeletonTheme>
    );
}

/** 4.1. Сторінка окремого простору (SpacePage) */
export function SpacePageSkeleton() {
    return (
        <TetroneSkeletonTheme>
            <div className="w-full flex items-start gap-[15px] font-tahoma text-[11px] text-text-main">
                {/* Ліва основна колонка */}
                <div className="flex-1 flex flex-col gap-[10px] min-w-0">
                    {/* Мобільна шапка простору */}
                    <div className="hidden max-lg:flex flex-col bg-bg-box border border-border overflow-hidden">
                        <div className="bg-theme-header-bg border-b border-border border-t-[2px] border-t-theme-link p-[6px_10px] flex items-center justify-between gap-[8px]">
                            <div className="flex items-center gap-[6px]">
                                <Skeleton width={135} height={13} />
                                <Skeleton width={54} height={14} />
                            </div>
                            <Skeleton width={75} height={10} />
                        </div>

                        <div className="p-[10px] flex items-start gap-[10px]">
                            <Skeleton width={72} height={72} className="shrink-0" />
                            <div className="flex-1 min-w-0 flex flex-col gap-[5px]">
                                <Skeleton width="88%" height={11} />
                                <Skeleton width="66%" height={11} />
                                <Skeleton width={145} height={10} />
                            </div>
                        </div>

                        <div className="px-[10px] pb-[10px] flex items-center gap-[6px]">
                            <div className="flex-1">
                                <Skeleton width="100%" height={24} />
                            </div>
                            <div className="flex-1">
                                <Skeleton width="100%" height={24} />
                            </div>
                            <Skeleton width={72} height={24} />
                        </div>

                        <div className="flex border-t border-border bg-bg-page p-[7px_12px] gap-[14px]">
                            <Skeleton width={48} height={11} />
                            <Skeleton width={68} height={11} />
                            <Skeleton width={54} height={11} />
                        </div>
                    </div>

                    {/* Десктопний блок інформації про простір (SpaceHeaderInfo) */}
                    <div className="bg-bg-box border border-border min-w-0 overflow-hidden max-lg:hidden">
                        <div className="bg-theme-header-bg border-b border-border border-t-[2px] border-t-theme-link p-[5px_10px] flex items-baseline justify-between gap-[10px]">
                            <Skeleton width={170} height={14} />
                            <Skeleton width={85} height={10} />
                        </div>

                        <div className="p-[10px] flex flex-col gap-[6px]">
                            <div className="flex items-center gap-[6px]">
                                <Skeleton width={120} height={11} />
                                <Skeleton width={95} height={11} />
                            </div>
                            <div className="flex items-center gap-[6px]">
                                <Skeleton width={120} height={11} />
                                <Skeleton width={110} height={11} />
                            </div>
                            <div className="flex items-center gap-[6px]">
                                <Skeleton width={120} height={11} />
                                <Skeleton width={130} height={11} />
                            </div>

                            <div className="mt-[4px] pt-[8px] border-t border-dashed border-border flex flex-col gap-[5px]">
                                <Skeleton width="84%" height={11} />
                                <Skeleton width="58%" height={11} />
                            </div>
                        </div>
                    </div>

                    {/* Блок учасників (SpaceMembersMini) */}
                    <div className="bg-bg-box border border-border">
                        <div className="bg-theme-header-bg p-[4px_8px] flex justify-between items-center border-b border-border border-t-[2px] border-t-theme-link">
                            <Skeleton width={85} height={11} />
                            <Skeleton width={45} height={10} />
                        </div>
                        <div className="bg-bg-page border-b border-border px-[8px] py-[4px]">
                            <Skeleton width={75} height={10} />
                        </div>
                        <div className="p-[8px] grid grid-cols-6 gap-[8px] max-md:grid-cols-3">
                            {Array.from({ length: 6 }).map((_, idx) => (
                                <div key={idx} className="flex flex-col items-center gap-[4px]">
                                    <Skeleton width={50} height={50} />
                                    <Skeleton width={44} height={10} />
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Стіна простору (SpaceWall) */}
                    <div className="bg-bg-box border border-border">
                        <div className="bg-theme-header-bg p-[6px_10px] border-b border-border">
                            <Skeleton width={70} height={11} />
                        </div>
                        <div className="p-[10px] bg-bg-page">
                            <div className="bg-bg-box border border-border p-[10px] mb-[10px]">
                                <Skeleton width="100%" height={34} />
                            </div>
                            <FeedSkeleton count={2} />
                        </div>
                    </div>
                </div>

                {/* Правий сайдбар простору (SpaceRightSidebar) */}
                <aside className="w-[210px] shrink-0 flex flex-col gap-[10px] max-lg:hidden">
                    <div className="bg-bg-box border border-border p-[4px] flex flex-col gap-[4px]">
                        <Skeleton width="100%" height={200} containerClassName="block leading-none" />
                        <Skeleton width="100%" height={25} />
                        <Skeleton width="100%" height={25} />
                    </div>

                    <div className="flex flex-col border border-border bg-bg-box divide-y divide-border">
                        {Array.from({ length: 4 }).map((_, idx) => (
                            <div key={idx} className="p-[6px_8px]">
                                <Skeleton width={idx === 1 ? 92 : 68} height={11} />
                            </div>
                        ))}
                    </div>

                    <div className="bg-bg-box border border-border">
                        <div className="bg-theme-header-bg p-[4px_8px] border-b border-border border-t-[2px] border-t-theme-link">
                            <Skeleton width={95} height={11} />
                        </div>
                        <div className="p-[6px] flex flex-col gap-[6px]">
                            {Array.from({ length: 2 }).map((_, idx) => (
                                <div key={idx} className="flex items-center gap-[8px] p-[2px]">
                                    <Skeleton width={32} height={32} className="shrink-0" />
                                    <div className="flex flex-col gap-[4px] flex-1 min-w-0">
                                        <Skeleton width="78%" height={11} />
                                        <Skeleton width="55%" height={9} />
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>

                    <div className="bg-bg-box border border-border">
                        <div className="bg-theme-header-bg p-[4px_8px] border-b border-border border-t-[2px] border-t-theme-link">
                            <Skeleton width={80} height={11} />
                        </div>
                        <div className="p-[8px] flex flex-col gap-[5px]">
                            <Skeleton width="92%" height={10} />
                            <Skeleton width="68%" height={10} />
                        </div>
                    </div>
                </aside>
            </div>
        </TetroneSkeletonTheme>
    );
}

/** 5. Рядки таблиці тікетів підтримки (SupportTicketList) */
export function SupportTicketTableRowsSkeleton({ rows = 4 }: { rows?: number }) {
    return (
        <TetroneSkeletonTheme>
            <>
                {Array.from({ length: rows }).map((_, idx) => (
                    <tr key={idx}>
                        <td className="border border-border p-[6px_10px]"><Skeleton width={28} height={11} /></td>
                        <td className="border border-border p-[6px_10px]"><Skeleton width="72%" height={11} /></td>
                        <td className="border border-border p-[6px_10px]"><Skeleton width={95} height={11} /></td>
                        <td className="border border-border p-[6px_10px]"><Skeleton width={70} height={16} /></td>
                        <td className="border border-border p-[6px_10px]"><Skeleton width={90} height={11} /></td>
                    </tr>
                ))}
            </>
        </TetroneSkeletonTheme>
    );
}

/** 6. Деталі тікета підтримки (SupportTicketDetail) */
export function SupportTicketDetailSkeleton() {
    return (
        <TetroneSkeletonTheme>
            <div>
                <div className="flex justify-between items-center bg-theme-header-bg p-[8px_10px] -mt-[20px] -mx-[20px] mb-[15px] border-b border-border max-md:-mt-[10px] max-md:-mx-[10px]">
                    <Skeleton width={210} height={13} />
                    <div className="flex items-center gap-[10px]">
                        <Skeleton width={68} height={18} />
                        <Skeleton width={88} height={24} />
                    </div>
                </div>

                <div className="border border-border bg-[rgba(128,128,128,0.02)] p-[15px] flex flex-col gap-[15px] mb-[20px]">
                    {Array.from({ length: 3 }).map((_, idx) => (
                        <div key={idx} className="flex items-start gap-[10px] p-[10px] bg-bg-box border border-border">
                            <Skeleton width={32} height={32} className="shrink-0" />
                            <div className="flex-1 flex flex-col gap-[5px]">
                                <div className="flex justify-between">
                                    <Skeleton width={120} height={11} />
                                    <Skeleton width={80} height={10} />
                                </div>
                                <Skeleton width="85%" height={11} />
                                <Skeleton width="55%" height={11} />
                            </div>
                        </div>
                    ))}
                </div>

                <Skeleton width="100%" height={80} />
            </div>
        </TetroneSkeletonTheme>
    );
}

export function TableRowsSkeleton({ cols = 5, rows = 5 }: { cols?: number; rows?: number }) {
    return (
        <TetroneSkeletonTheme>
            <>
                {Array.from({ length: rows }).map((_, rIdx) => (
                    <tr key={rIdx}>
                        {Array.from({ length: cols }).map((__, cIdx) => (
                            <td key={cIdx} className="p-[10px] border-b border-bg-page">
                                <Skeleton width={cIdx === 1 ? '75%' : '60%'} height={11} />
                            </td>
                        ))}
                    </tr>
                ))}
            </>
        </TetroneSkeletonTheme>
    );
}

export function AdminCardsSkeleton({ count = 4 }: { count?: number }) {
    return (
        <TetroneSkeletonTheme>
            <div className="flex flex-col gap-[10px]">
                {Array.from({ length: count }).map((_, idx) => (
                    <div key={idx} className="bg-bg-box border border-border p-[12px] flex flex-col gap-[8px]">
                        <div className="flex items-center justify-between gap-[10px]">
                            <div className="flex items-center gap-[10px]">
                                <Skeleton width={40} height={40} />
                                <div className="flex flex-col gap-[4px]">
                                    <Skeleton width={150} height={12} />
                                    <Skeleton width={110} height={10} />
                                </div>
                            </div>
                            <Skeleton width={80} height={22} />
                        </div>
                        <Skeleton width="85%" height={11} />
                        <Skeleton width="55%" height={11} />
                    </div>
                ))}
            </div>
        </TetroneSkeletonTheme>
    );
}

/** 7. Дашборд адміністратора (AdminDashboard) */
export function AdminDashboardSkeleton() {
    return (
        <TetroneSkeletonTheme>
            <div className="flex flex-col gap-[15px]">
                <div className="grid grid-cols-2 md:grid-cols-4 bg-bg-box border border-border">
                    {Array.from({ length: 4 }).map((_, idx) => (
                        <div key={idx} className="p-[12px_10px] text-center border-b md:border-b-0 border-r last:border-r-0 border-border flex flex-col items-center gap-[6px]">
                            <Skeleton width={85} height={11} />
                            <Skeleton width={52} height={20} />
                        </div>
                    ))}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-[15px]">
                    {Array.from({ length: 4 }).map((_, idx) => (
                        <div key={idx} className="bg-bg-box border border-border">
                            <div className="bg-header-bg p-[6px_10px] border-b border-border">
                                <Skeleton width={140} height={12} />
                            </div>
                            <div className="p-[12px] h-[180px] flex flex-col justify-between">
                                <Skeleton width="100%" height={125} />
                                <Skeleton width="60%" height={10} />
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </TetroneSkeletonTheme>
    );
}

/** 8. Список діалогів у чаті (ConversationList) */
export function ChatConversationsSkeleton({ count = 6 }: { count?: number }) {
    return (
        <TetroneSkeletonTheme>
            <div className="flex flex-col divide-y divide-border flex-1">
                {Array.from({ length: count }).map((_, idx) => (
                    <div key={idx} className="flex items-center gap-[10px] p-[10px]">
                        <Skeleton width={42} height={42} className="shrink-0" />
                        <div className="flex-1 min-w-0 flex flex-col gap-[5px]">
                            <div className="flex justify-between items-center">
                                <Skeleton width={130} height={12} />
                                <Skeleton width={42} height={9} />
                            </div>
                            <Skeleton width="72%" height={10} />
                        </div>
                    </div>
                ))}
            </div>
        </TetroneSkeletonTheme>
    );
}

/** 9. Картки стікер-паків у сітці (CatalogTab / MyPacksTab) */
export function StickerPacksGridSkeleton({ count = 6 }: { count?: number }) {
    return (
        <TetroneSkeletonTheme>
            <>
                {Array.from({ length: count }).map((_, idx) => (
                    <div
                        key={idx}
                        className="flex flex-col justify-between p-[10px] bg-bg-page border border-border min-h-[132px]"
                    >
                        <div className="flex items-start gap-[10px]">
                            <Skeleton width={46} height={46} className="shrink-0" />
                            <div className="flex-1 min-w-0 flex flex-col gap-[5px]">
                                <Skeleton width="75%" height={12} />
                                <Skeleton width="50%" height={10} />
                                <Skeleton width={65} height={9} />
                            </div>
                        </div>
                        <div className="grid grid-cols-5 gap-[4px] my-[8px]">
                            {Array.from({ length: 5 }).map((__, sIdx) => (
                                <Skeleton key={sIdx} width="100%" height={28} />
                            ))}
                        </div>
                        <Skeleton width="100%" height={22} />
                    </div>
                ))}
            </>
        </TetroneSkeletonTheme>
    );
}

/** 10. Пікер стікерів (StickerPicker) */
export function StickerPickerSkeleton({ compact = false }: { compact?: boolean }) {
    const itemHeight = compact ? 40 : 50;
    return (
        <TetroneSkeletonTheme>
            <div className="pt-[6px] flex flex-col gap-[10px]">
                {Array.from({ length: 2 }).map((_, sectionIdx) => (
                    <div key={sectionIdx}>
                        <div className="pb-[4px] mb-[4px] border-b border-border flex justify-between items-center">
                            <Skeleton width={95} height={10} />
                            <Skeleton width={20} height={9} />
                        </div>
                        <div className="grid grid-cols-5 gap-[3px]">
                            {Array.from({ length: 10 }).map((__, idx) => (
                                <Skeleton key={idx} width="100%" height={itemHeight} />
                            ))}
                        </div>
                    </div>
                ))}
            </div>
        </TetroneSkeletonTheme>
    );
}

/** 11. Тултіп стікер-паку (StickerTooltip) */
export function StickerTooltipSkeleton() {
    return (
        <TetroneSkeletonTheme>
            <div className="flex flex-col gap-[8px]">
                <div className="flex items-start gap-[8px]">
                    <Skeleton width={40} height={40} className="shrink-0" />
                    <div className="flex-1 min-w-0 flex flex-col gap-[4px]">
                        <Skeleton width="80%" height={11} />
                        <Skeleton width="60%" height={10} />
                        <Skeleton width={55} height={9} />
                    </div>
                </div>
                <div className="grid grid-cols-5 gap-[3px] bg-bg-page p-[4px] border border-border">
                    {Array.from({ length: 5 }).map((_, idx) => (
                        <Skeleton key={idx} width="100%" height={30} />
                    ))}
                </div>
                <Skeleton width="100%" height={22} />
            </div>
        </TetroneSkeletonTheme>
    );
}

/** 12. Налаштування сесій (SessionsSettings) */
export function SessionsSettingsSkeleton() {
    return (
        <TetroneSkeletonTheme>
            <div className="flex flex-col gap-[15px]">
                <div className="bg-bg-page border border-border p-[10px_12px] flex justify-between items-center gap-[10px]">
                    <div className="flex flex-col gap-[5px] flex-1">
                        <Skeleton width={140} height={13} />
                        <Skeleton width="70%" height={10} />
                    </div>
                    <Skeleton width={95} height={22} />
                </div>
                {Array.from({ length: 2 }).map((_, boxIdx) => (
                    <div key={boxIdx} className="bg-bg-box border border-border">
                        <div className="bg-bg-page border-b border-border p-[6px_12px] flex justify-between">
                            <Skeleton width={130} height={11} />
                            <Skeleton width={90} height={10} />
                        </div>
                        <div className="p-[10px_12px] flex flex-col gap-[8px]">
                            <div className="flex items-center justify-between gap-[12px] p-[10px_12px] border border-border bg-bg-page">
                                <div className="flex items-center gap-[12px] flex-1">
                                    <Skeleton width={34} height={34} className="shrink-0" />
                                    <div className="flex flex-col gap-[5px] flex-1">
                                        <Skeleton width={160} height={11} />
                                        <Skeleton width={190} height={10} />
                                        <Skeleton width={140} height={10} />
                                    </div>
                                </div>
                                {boxIdx === 1 && <Skeleton width={90} height={24} />}
                            </div>
                        </div>
                    </div>
                ))}
            </div>
        </TetroneSkeletonTheme>
    );
}

/** 13. Налаштування приватності (PrivacySettings) */
export function PrivacySettingsSkeleton() {
    return (
        <TetroneSkeletonTheme>
            <div className="flex flex-col gap-[15px]">
                <div className="mb-[10px] flex flex-col gap-[5px]">
                    <Skeleton width={160} height={13} />
                    <Skeleton width="65%" height={10} />
                </div>
                <div className="flex flex-col gap-[12px]">
                    {Array.from({ length: 6 }).map((_, idx) => (
                        <div key={idx} className="flex items-center max-md:flex-col max-md:items-start max-md:gap-[4px]">
                            <div className="w-[180px] shrink-0 pr-[15px] flex justify-end max-md:justify-start">
                                <Skeleton width={120} height={11} />
                            </div>
                            <Skeleton width={200} height={26} />
                        </div>
                    ))}
                </div>
            </div>
        </TetroneSkeletonTheme>
    );
}

/** 14. Екранний час (ScreenTimeTab) */
export function ScreenTimeSkeleton() {
    return (
        <TetroneSkeletonTheme>
            <div className="bg-bg-box border border-border rounded-[2px]">
                <div className="bg-input-bg border-b border-border p-[15px] flex flex-col items-center gap-[8px]">
                    <Skeleton width={130} height={11} />
                    <Skeleton width={160} height={28} />
                    <Skeleton width="60%" height={10} />
                </div>
                <div className="p-[15px] flex flex-col gap-[8px]">
                    <div className="flex justify-between items-center border-b border-border pb-[6px] mb-[4px]">
                        <Skeleton width={110} height={12} />
                        <Skeleton width={115} height={22} />
                    </div>
                    {Array.from({ length: 5 }).map((_, idx) => (
                        <div key={idx} className="flex justify-between items-center py-[6px] px-[8px] border-b border-dashed border-border last:border-none">
                            <Skeleton width={80} height={11} />
                            <Skeleton width={65} height={11} />
                        </div>
                    ))}
                </div>
            </div>
        </TetroneSkeletonTheme>
    );
}

/** 15. Статистика простору (SpaceStatsTab) */
export function SpaceStatsSkeleton() {
    return (
        <TetroneSkeletonTheme>
            <div className="flex flex-col gap-[10px]">
                <div className="bg-theme-header-bg border border-border border-t-[2px] border-t-theme-link p-[5px_10px] flex flex-col gap-[4px]">
                    <Skeleton width={140} height={12} />
                    <Skeleton width={210} height={10} />
                </div>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-[10px]">
                    {Array.from({ length: 4 }).map((_, idx) => (
                        <div key={idx} className="bg-bg-page border border-border p-[10px] flex flex-col gap-[6px]">
                            <Skeleton width={80} height={10} />
                            <Skeleton width={48} height={18} />
                            <Skeleton width={75} height={10} />
                        </div>
                    ))}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-[10px]">
                    {Array.from({ length: 2 }).map((_, idx) => (
                        <div key={idx} className="bg-bg-box border border-border p-[12px] flex flex-col gap-[10px]">
                            <Skeleton width={135} height={11} />
                            <Skeleton width="100%" height={74} />
                        </div>
                    ))}
                </div>
            </div>
        </TetroneSkeletonTheme>
    );
}