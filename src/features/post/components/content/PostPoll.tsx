import { useState, type MouseEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import PostService from '@features/post/services/post.service';
import PollVotersModal from '@/features/post/components/modals/PollVotersModal';
import { notifyError, notifySuccess } from '@common/Notify';
import { useModal } from '@context/ModalContext';
import Button from '@ui/Button';
import type { PollData, PollOption, PollVoter } from '@features/post/types/post';

const CHART_COLORS = ['#597DA3', '#4B8B5A', '#C88A2E', '#B84A4A', '#7A68A6', '#3E8E9E', '#9E943B'];

export interface PostPollProps {
    poll: PollData;
    postId: number | string;
    isOwner?: boolean;
}

interface QuizState {
    options: PollOption[];
    explanation: string | null;
}

interface ChartPoint {
    date: string;
    [key: string]: string | number;
}

interface CustomTooltipProps {
    active?: boolean;
    payload?: Array<{
        name?: string;
        value?: string | number;
        color?: string;
    }>;
    label?: string;
}

interface VoteOverrideState {
    sourcePoll: PollData;
    results: Record<string | number, number>;
    totalVotes: number;
    votedOptionIds: Array<number | string>;
    quizData: QuizState | null;
}

interface DraftOverrideState {
    sourcePoll: PollData;
    ids: Array<number | string>;
}

interface ClosedOverrideState {
    sourcePoll: PollData;
    isClosed: boolean;
}

function PollStatsTooltip({ active, payload, label }: CustomTooltipProps) {
    if (!active || !payload || payload.length === 0) return null;

    return (
        <div className="bg-bg-box border border-border p-[6px_8px] text-[11px] font-tahoma shadow-sm">
            <p className="font-bold text-[#2B587A] dark:text-theme-link mb-[4px] border-b border-border pb-[2px]">
                {label}
            </p>
            {payload.map((entry, index) => (
                <p key={index} className="m-0 flex items-center gap-[6px] leading-[1.4]">
                    <span
                        className="w-[8px] h-[8px] inline-block shrink-0"
                        style={{ backgroundColor: entry.color }}
                    />
                    <span className="text-text-muted">{entry.name}:</span>
                    <span className="font-bold text-text-main tabular-nums">{entry.value}</span>
                </p>
            ))}
        </div>
    );
}

export default function PostPoll({ poll, postId, isOwner }: PostPollProps) {
    const { t } = useTranslation();
    const { openConfirm } = useModal();

    const [voteOverride, setVoteOverride] = useState<VoteOverrideState | null>(null);
    const [draftOverride, setDraftOverride] = useState<DraftOverrideState | null>(null);
    const [closedOverride, setClosedOverride] = useState<ClosedOverrideState | null>(null);

    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [votersData, setVotersData] = useState<Record<string | number, PollVoter[]> | null>(null);
    const [isVotersModalOpen, setIsVotersModalOpen] = useState<boolean>(false);
    const [scrollToOptionId, setScrollToOptionId] = useState<number | string | null>(null);
    const [isLoadingVoters, setIsLoadingVoters] = useState<boolean>(false);

    const [showStats, setShowStats] = useState<boolean>(false);
    const [chartData, setChartData] = useState<ChartPoint[] | null>(null);
    const [isLoadingStats, setIsLoadingStats] = useState<boolean>(false);

    if (!poll) return null;

    const activeVote = voteOverride?.sourcePoll === poll ? voteOverride : null;
    const results = activeVote ? activeVote.results : (poll.results || {});
    const totalVotes = activeVote ? activeVote.totalVotes : (poll.total_voters_count || 0);
    const votedOptionIds = activeVote ? activeVote.votedOptionIds : (poll.voted_option_ids || []);
    const draftOptionIds = draftOverride?.sourcePoll === poll ? draftOverride.ids : votedOptionIds;
    const isClosed = closedOverride?.sourcePoll === poll ? closedOverride.isClosed : Boolean(poll.is_closed);
    const quizData: QuizState | null = activeVote
        ? activeVote.quizData
        : poll.type === 'quiz' && (poll.voted_option_ids?.length ?? 0) > 0
          ? { options: poll.options, explanation: poll.explanation }
          : null;

    const effectiveTotal =
        totalVotes || Object.values(results).reduce((acc, curr) => acc + (Number(curr) || 0), 0);

    const getPercentage = (optionId: number | string): number => {
        if (effectiveTotal === 0) return 0;
        const count = Number(results[optionId]) || 0;
        return Math.round((count / effectiveTotal) * 100);
    };

    const hasDraftChanges =
        JSON.stringify([...draftOptionIds].sort()) !== JSON.stringify([...votedOptionIds].sort());

    const submitVote = (idsToSubmit: Array<number | string>) => {
        if (idsToSubmit.length === 0 || isClosed) return;
        setIsLoading(true);

        PostService.votePoll(postId, idsToSubmit)
            .onSuccess((res: {
                code?: string;
                poll: {
                    results: Record<string | number, number>;
                    total_voters_count?: number;
                    voted_option_ids: Array<number | string>;
                    quiz_data?: QuizState;
                };
            }) => {
                setVoteOverride({
                    sourcePoll: poll,
                    results: res.poll.results,
                    totalVotes: res.poll.total_voters_count ?? 0,
                    votedOptionIds: res.poll.voted_option_ids,
                    quizData: res.poll.quiz_data ?? quizData,
                });
                setDraftOverride({
                    sourcePoll: poll,
                    ids: res.poll.voted_option_ids,
                });
                setVotersData(null);

                notifySuccess(t(`code.${res.code || 'VOTE_REGISTERED'}`));
                setIsLoading(false);
            })
            .onError((err: { code?: string }) => {
                notifyError(t(`code.${err.code || 'ERR_UNKNOWN'}`));
                setDraftOverride({ sourcePoll: poll, ids: votedOptionIds });
                setIsLoading(false);
            });
    };

    const openVotersModal = (optionId?: number | string, e?: MouseEvent) => {
        if (e) e.stopPropagation();
        if (poll.is_anonymous || optionId === undefined) return;

        setScrollToOptionId(optionId);
        setIsVotersModalOpen(true);
        if (votersData) return;

        setIsLoadingVoters(true);

        PostService.getPollVoters(postId)
            .onSuccess((res: { voters: Record<string | number, PollVoter[]> }) => {
                setVotersData(res.voters);
                setIsLoadingVoters(false);
            })
            .onError((err: { code?: string }) => {
                notifyError(t(`code.${err.code || 'ERR_UNKNOWN'}`));
                setIsVotersModalOpen(false);
                setIsLoadingVoters(false);
            });
    };

    const showResults = votedOptionIds.length > 0 || isClosed;
    const isQuiz = poll.type === 'quiz';
    const optionsToRender = quizData ? quizData.options : poll.options;

    const handleTotalVotesClick = (e: MouseEvent<HTMLSpanElement>) => {
        if (!poll.is_anonymous && totalVotes > 0) {
            openVotersModal(optionsToRender[0]?.id, e);
        }
    };

    const handleClosePollClick = async () => {
        const isConfirmed = await openConfirm(t('poll.close_confirm_text'), t('poll.close_poll_title'));
        if (!isConfirmed) return;

        setIsLoading(true);

        PostService.closePoll(postId)
            .onSuccess((res: { code?: string }) => {
                setClosedOverride({ sourcePoll: poll, isClosed: true });
                notifySuccess(t(`code.${res.code || 'POLL_CLOSED'}`));
                setIsLoading(false);
            })
            .onError((err: { code?: string }) => {
                notifyError(t(`code.${err.code || 'ERR_UNKNOWN'}`));
                setIsLoading(false);
            });
    };

    const toggleStats = () => {
        if (showStats) {
            setShowStats(false);
            return;
        }

        setShowStats(true);
        if (!chartData) {
            setIsLoadingStats(true);

            PostService.getPollStats(postId)
                .onSuccess((res: { chart?: ChartPoint[] }) => {
                    if (res?.chart) setChartData(res.chart);
                    setIsLoadingStats(false);
                })
                .onError((err: { code?: string }) => {
                    notifyError(t(`code.${err.code || 'ERR_UNKNOWN'}`));
                    setShowStats(false);
                    setIsLoadingStats(false);
                });
        }
    };

    const handleOptionClick = (optionId: number | string) => {
        if (isLoading || isClosed) return;
        if (votedOptionIds.length > 0 && !poll.can_change_vote) return;

        if (poll.is_multiple_choice) {
            const newDraft = draftOptionIds.includes(optionId)
                ? draftOptionIds.filter((id) => id !== optionId)
                : [...draftOptionIds, optionId];
            setDraftOverride({ sourcePoll: poll, ids: newDraft });
        } else {
            if (draftOptionIds.includes(optionId)) return;
            setDraftOverride({ sourcePoll: poll, ids: [optionId] });
            submitVote([optionId]);
        }
    };

    const cancelDraft = () => setDraftOverride({ sourcePoll: poll, ids: votedOptionIds });

    return (
        <div className="mt-[10px] border border-border bg-bg-box font-tahoma text-[11px] text-text-main w-full box-border">
            <div className="bg-[#DAE2E8] dark:bg-bg-page border-b border-border px-[10px] py-[6px] flex items-start justify-between gap-[10px]">
                <div className="flex items-start gap-[6px] min-w-0">
                    <svg
                        className="w-[13px] h-[13px] mt-[1px] text-[#45688E] dark:text-theme-link shrink-0"
                        viewBox="0 0 16 16"
                        fill="currentColor"
                        aria-hidden="true"
                    >
                        <path d="M1 2h14v2H1V2zm0 5h10v2H1V7zm0 5h12v2H1v-2z" />
                    </svg>
                    <span className="font-bold text-[12px] text-[#2B587A] dark:text-theme-link leading-[1.35] break-words">
                        {poll.question}
                    </span>
                </div>

                <span className="text-[10px] text-[#607387] dark:text-text-muted whitespace-nowrap shrink-0 pt-[1px]">
                    {poll.is_anonymous ? t('post.anonymous_poll') : t('common.poll')}
                </span>
            </div>

            <div className="p-[10px]">
                {!showResults ? (
                    <div className="flex flex-col gap-[3px]">
                        {optionsToRender.map((option) => {
                            const isSelected = draftOptionIds.includes(option.id);
                            return (
                                <div
                                    key={option.id}
                                    onClick={() => handleOptionClick(option.id)}
                                    className={`flex items-center gap-[8px] px-[8px] py-[5px] border cursor-pointer select-none transition-colors ${
                                        isSelected
                                            ? 'bg-[#EDF1F5] dark:bg-bg-page border-[#B7C8D9] dark:border-theme-link'
                                            : 'border-transparent hover:bg-[#F5F7FA] dark:hover:bg-bg-page hover:border-border'
                                    }`}
                                >
                                    <input
                                        type={poll.is_multiple_choice ? 'checkbox' : 'radio'}
                                        name={`poll-${postId}`}
                                        checked={isSelected}
                                        readOnly
                                        className="m-0 pointer-events-none w-[13px] h-[13px] accent-[#45688E] dark:accent-theme-link shrink-0"
                                    />
                                    <span className="text-[11px] text-text-main leading-[1.35] break-words">
                                        {option.text}
                                    </span>
                                </div>
                            );
                        })}
                    </div>
                ) : (
                    <div className="flex flex-col gap-[8px]">
                        {optionsToRender.map((option) => {
                            const isVoted = votedOptionIds.includes(option.id);
                            const isSelected = draftOptionIds.includes(option.id);
                            const percent = getPercentage(option.id);
                            const rawCount = Number(results[option.id]) || 0;
                            const canVoteNow = (votedOptionIds.length === 0 || poll.can_change_vote) && !isClosed;

                            let barFillClass = 'bg-[#DAE2E8] dark:bg-[rgba(91,155,213,0.28)]';
                            let statusMarker: 'correct' | 'wrong' | 'chosen' | null = null;

                            if (isQuiz && quizData) {
                                if (option.is_correct) {
                                    barFillClass = 'bg-[#C4E3C4] dark:bg-[rgba(75,179,75,0.42)]';
                                    statusMarker = 'correct';
                                } else if (isVoted) {
                                    barFillClass = 'bg-[#EBC4C4] dark:bg-[rgba(230,70,70,0.42)]';
                                    statusMarker = 'wrong';
                                }
                            } else if (isSelected) {
                                barFillClass = 'bg-[#B7C8D9] dark:bg-[rgba(91,155,213,0.52)]';
                                statusMarker = 'chosen';
                            }

                            return (
                                <div
                                    key={option.id}
                                    onClick={() => handleOptionClick(option.id)}
                                    className={`select-none ${canVoteNow ? 'cursor-pointer group' : 'cursor-default'}`}
                                >
                                    <div className="flex items-baseline justify-between gap-[10px] mb-[3px]">
                                        <div className="flex items-center gap-[5px] min-w-0">
                                            {poll.is_multiple_choice && canVoteNow && (
                                                <input
                                                    type="checkbox"
                                                    checked={isSelected}
                                                    readOnly
                                                    className="m-0 pointer-events-none w-[12px] h-[12px] accent-[#45688E] dark:accent-theme-link shrink-0"
                                                />
                                            )}

                                            <span
                                                className={`text-[11px] leading-[1.3] break-words ${
                                                    isSelected ? 'font-bold text-text-main' : 'text-text-main'
                                                } ${canVoteNow ? 'group-hover:text-theme-link' : ''}`}
                                            >
                                                {option.text}
                                            </span>

                                            {statusMarker === 'correct' && (
                                                <svg
                                                    className="w-[12px] h-[12px] text-[#357A38] shrink-0"
                                                    viewBox="0 0 12 12"
                                                    fill="none"
                                                    stroke="currentColor"
                                                    strokeWidth="2"
                                                >
                                                    <polyline points="2 6.5 4.8 9.2 10 3" />
                                                </svg>
                                            )}
                                            {statusMarker === 'wrong' && (
                                                <svg
                                                    className="w-[11px] h-[11px] text-[#B83B3B] shrink-0"
                                                    viewBox="0 0 12 12"
                                                    fill="none"
                                                    stroke="currentColor"
                                                    strokeWidth="2"
                                                >
                                                    <path d="M2.5 2.5L9.5 9.5M9.5 2.5L2.5 9.5" />
                                                </svg>
                                            )}
                                            {statusMarker === 'chosen' && (
                                                <svg
                                                    className="w-[11px] h-[11px] text-[#45688E] dark:text-theme-link shrink-0"
                                                    viewBox="0 0 12 12"
                                                    fill="none"
                                                    stroke="currentColor"
                                                    strokeWidth="2"
                                                >
                                                    <polyline points="2 6.5 4.8 9.2 10 3" />
                                                </svg>
                                            )}
                                        </div>

                                        <div className="flex items-baseline gap-[6px] shrink-0 tabular-nums">
                                            <span className="text-[10px] text-text-muted">
                                                {rawCount}
                                            </span>
                                            <span
                                                className={`font-bold text-[11px] min-w-[32px] text-right ${
                                                    !poll.is_anonymous
                                                        ? 'text-theme-link cursor-pointer hover:underline'
                                                        : 'text-text-main cursor-default'
                                                }`}
                                                onClick={(e) => openVotersModal(option.id, e)}
                                            >
                                                {percent}%
                                            </span>
                                        </div>
                                    </div>

                                    <div className="h-[13px] w-full bg-[#F1F3F5] dark:bg-bg-page border border-[#D3DBE3] dark:border-border overflow-hidden">
                                        <div
                                            className={`h-full ${barFillClass} transition-all duration-300`}
                                            style={{ width: `${percent}%` }}
                                        />
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                )}

                {isQuiz && showResults && quizData?.explanation && (
                    <div className="mt-[10px] p-[7px_10px] bg-[#F7F9FB] dark:bg-bg-page border border-[#C3D1E0] dark:border-border text-[11px] text-text-main">
                        <span className="font-bold text-[#2B587A] dark:text-theme-link mr-[5px]">
                            {t('poll.explanation_title')}
                        </span>
                        <span>{quizData.explanation}</span>
                    </div>
                )}

                {poll.is_multiple_choice && hasDraftChanges && !isClosed && (
                    <div className="flex items-center gap-[10px] mt-[10px] pt-[8px] border-t border-border">
                        <Button
                            onClick={() => submitVote(draftOptionIds)}
                            disabled={isLoading || draftOptionIds.length === 0}
                        >
                            {t('action.vote')}
                        </Button>
                        {votedOptionIds.length > 0 && (
                            <button
                                type="button"
                                className="bg-transparent border-none text-theme-link cursor-pointer hover:underline text-[11px] p-0"
                                onClick={cancelDraft}
                                disabled={isLoading}
                            >
                                {t('action.cancel')}
                            </button>
                        )}
                    </div>
                )}

                {showStats && (
                    <div className="mt-[10px] pt-[10px] border-t border-border">
                        <div className="text-[11px] font-bold text-[#2B587A] dark:text-theme-link mb-[10px] flex items-center justify-between">
                            <span>{t('poll.stats')}</span>
                            <button
                                type="button"
                                className="bg-transparent border-none text-theme-link cursor-pointer hover:underline text-[11px] m-0 p-0 outline-none"
                                onClick={toggleStats}
                            >
                                {t('poll.hide_stats')}
                            </button>
                        </div>
                        {isLoadingStats ? (
                            <div className="text-[11px] text-text-muted italic text-center py-[16px]">
                                {t('common.loading')}
                            </div>
                        ) : chartData && chartData.length > 0 ? (
                            <div className="h-[200px] w-full text-[10px]">
                                <ResponsiveContainer width="100%" height="100%">
                                    <BarChart data={chartData} margin={{ top: 5, right: 5, left: -25, bottom: 0 }}>
                                        <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
                                        <XAxis
                                            dataKey="date"
                                            tick={{ fill: 'var(--color-text-muted)' }}
                                            tickFormatter={(val: string) => val.slice(5)}
                                            tickMargin={8}
                                        />
                                        <YAxis
                                            tick={{ fill: 'var(--color-text-muted)' }}
                                            allowDecimals={false}
                                            tickMargin={8}
                                        />
                                        <Tooltip content={<PollStatsTooltip />} cursor={{ fill: 'var(--color-bg-hover)' }} />

                                        {optionsToRender.map((opt, i) => (
                                            <Bar
                                                key={opt.id}
                                                dataKey={`option_${opt.id}`}
                                                name={opt.text}
                                                stackId="a"
                                                fill={CHART_COLORS[i % CHART_COLORS.length]}
                                                radius={[0, 0, 0, 0]}
                                                maxBarSize={44}
                                            />
                                        ))}
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        ) : (
                            <div className="text-[11px] text-text-muted italic text-center py-[16px]">
                                {t('poll.stats_empty')}
                            </div>
                        )}
                    </div>
                )}
            </div>

            <div className="bg-[#F7F8FA] dark:bg-bg-page border-t border-border px-[10px] py-[6px] flex flex-wrap justify-between items-center gap-[8px] text-[11px] text-text-muted">
                <div className="flex items-center gap-[6px]">
                    <span
                        className={`tabular-nums ${
                            !poll.is_anonymous && totalVotes > 0
                                ? 'cursor-pointer text-theme-link hover:underline font-bold'
                                : ''
                        }`}
                        onClick={handleTotalVotesClick}
                    >
                        {t('entities.vote', { count: totalVotes })}
                    </span>
                    {isClosed && (
                        <>
                            <span className="opacity-50">|</span>
                            <span className="font-bold text-theme-error">
                                {t('poll.closed_badge')}
                            </span>
                        </>
                    )}
                </div>

                <div className="flex items-center gap-[8px]">
                    {showResults && !showStats && (
                        <button
                            type="button"
                            className="bg-transparent border-none text-theme-link cursor-pointer hover:underline p-0 text-[11px]"
                            onClick={toggleStats}
                        >
                            {t('poll.view_stats')}
                        </button>
                    )}
                    {showResults && !showStats && isOwner && !isClosed && (
                        <span className="opacity-40">|</span>
                    )}
                    {isOwner && !isClosed && (
                        <button
                            type="button"
                            className="bg-transparent border-none text-theme-error cursor-pointer hover:underline p-0 text-[11px]"
                            onClick={handleClosePollClick}
                        >
                            {t('action.close')}
                        </button>
                    )}
                </div>
            </div>

            <PollVotersModal
                isOpen={isVotersModalOpen}
                onClose={() => setIsVotersModalOpen(false)}
                pollData={votersData}
                optionsToRender={optionsToRender}
                results={results}
                pollQuestion={poll.question}
                totalVoters={totalVotes}
                scrollToOptionId={scrollToOptionId}
                isLoadingInitial={isLoadingVoters}
            />
        </div>
    );
}
