import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';
import Button from '@ui/Button';
import Avatar from '@ui/Avatar';
import InfiniteScrollList from '@common/InfiniteScrollList';
import Modal from '@components/modals/Modal';
import type { PollVotersModalProps } from '@features/post/types/post';

export default function PollVotersModal({
    isOpen,
    onClose,
    pollData,
    optionsToRender,
    results,
    pollQuestion,
    totalVoters,
    scrollToOptionId,
    isLoadingInitial = false,
    isLoadingMore = false,
    hasMore = false,
    onLoadMore,
    error,
    onRetry,
}: PollVotersModalProps) {
    const { t } = useTranslation();
    const modalBodyRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        if (isOpen && scrollToOptionId && !isLoadingInitial) {
            const timer = setTimeout(() => {
                const element = document.getElementById(`poll-option-group-${scrollToOptionId}`);
                if (element && modalBodyRef.current) {
                    element.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }
            }, 100);
            return () => clearTimeout(timer);
        }
        return undefined;
    }, [isOpen, scrollToOptionId, isLoadingInitial, pollData]);

    if (!isOpen) return null;

    const loadedVotersCount = optionsToRender.reduce((sum, opt) => {
        return sum + (pollData?.[opt.id]?.length || 0);
    }, 0);

    const footerBtn = <Button onClick={onClose}>{t('action.close')}</Button>;

    return (
        <Modal
            isOpen={isOpen}
            onClose={onClose}
            title={`${pollQuestion || t('poll.voters_title')} (${totalVoters})`}
            sizeClass="modal-md"
            footer={footerBtn}
            bodyClassName="!p-0 h-[400px] overflow-y-auto"
        >
            <div ref={modalBodyRef} className="font-tahoma text-[11px]">
                <InfiniteScrollList
                    itemsCount={loadedVotersCount}
                    isLoadingInitial={isLoadingInitial}
                    isLoadingMore={isLoadingMore}
                    hasMore={hasMore}
                    onLoadMore={onLoadMore ?? (() => {})}
                    error={Boolean(error)}
                    onRetry={onRetry}
                    className="flex flex-col"
                >
                    {optionsToRender.map((opt) => {
                        const voters = pollData?.[opt.id] || [];
                        const totalCountForOption = results[opt.id] || 0;

                        return (
                            <div key={opt.id} id={`poll-option-group-${opt.id}`} className="border-b border-border last:border-b-0">
                                <div className="sticky top-0 bg-[#DAE2E8] dark:bg-bg-page border-b border-border py-[5px] px-[12px] flex items-center justify-between gap-[10px] z-[5]">
                                    <h4 className="m-0 text-[11px] font-bold text-[#2B587A] dark:text-theme-link truncate">
                                        {opt.text}
                                    </h4>
                                    <span className="bg-[#597DA3] dark:bg-theme-brand text-white text-[10px] px-[6px] py-[1px] font-bold tabular-nums shrink-0">
                                        {totalCountForOption}
                                    </span>
                                </div>

                                <div className="flex flex-col bg-bg-box">
                                    {voters.length > 0 ? (
                                        voters.map((voter) => (
                                            <Link
                                                to={`/${voter.username}`}
                                                key={voter.id}
                                                className="flex items-center gap-[10px] py-[6px] px-[12px] border-b border-border last:border-b-0 transition-colors hover:bg-[#EDF1F5] dark:hover:bg-bg-page no-underline"
                                            >
                                                <Avatar
                                                    user={voter}
                                                    className="w-[30px] h-[30px] border border-border object-cover shrink-0"
                                                />
                                                <div className="flex flex-col min-w-0">
                                                    <span className="font-bold text-[11px] text-theme-link hover:underline truncate">
                                                        {voter.first_name || voter.username} {voter.last_name || ''}
                                                    </span>
                                                    {voter.username && (
                                                        <span className="text-[10px] text-text-muted truncate">
                                                            @{voter.username}
                                                        </span>
                                                    )}
                                                </div>
                                            </Link>
                                        ))
                                    ) : (
                                        <div className="py-[12px] px-[12px] text-[11px] text-text-muted italic bg-bg-page">
                                            {t('poll.no_voters_yet')}
                                        </div>
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </InfiniteScrollList>
            </div>
        </Modal>
    );
}
