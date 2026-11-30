import { useState, type ChangeEvent } from 'react';
import { useTranslation } from 'react-i18next';
import Button from '@ui/Button';
import Input from '@ui/Input';
import Textarea from '@ui/Textarea';
import { notifyError } from '@common/Notify';
import type { PollCreatorProps, PollDraftData, PollDraftOption } from '@features/post/types/post';

export default function PollCreator({ initialData, onSave, onCancel }: PollCreatorProps) {
    const { t } = useTranslation();

    const [question, setQuestion] = useState<string>(initialData?.question || '');
    const [options, setOptions] = useState<Array<PollDraftOption & { id: number | string }>>(
        () =>
            (initialData?.options || [
                { id: 1, text: '', is_correct: false },
                { id: 2, text: '', is_correct: false },
            ]).map((opt, idx) => ({ ...opt, id: opt.id ?? idx + 1 }))
    );

    const [isAnonymous, setIsAnonymous] = useState<boolean>(initialData?.is_anonymous || false);
    const [isMultipleChoice, setIsMultipleChoice] = useState<boolean>(initialData?.is_multiple_choice || false);
    const [canChangeVote, setCanChangeVote] = useState<boolean>(initialData?.can_change_vote || false);
    const [isQuiz, setIsQuiz] = useState<boolean>(initialData?.type === 'quiz' || false);
    const [explanation, setExplanation] = useState<string>(initialData?.explanation || '');

    const handleAddOption = () => {
        if (options.length >= 16) {
            notifyError(t('poll.max_options_reached'));
            return;
        }
        setOptions([...options, { id: Date.now(), text: '', is_correct: false }]);
    };

    const handleRemoveOption = (id: number | string) => {
        if (options.length <= 2) {
            notifyError(t('poll.min_options_reached'));
            return;
        }
        setOptions(options.filter((opt) => opt.id !== id));
    };

    const handleOptionChange = (id: number | string, text: string) => {
        setOptions(options.map((opt) => (opt.id === id ? { ...opt, text } : opt)));
    };

    const handleSetCorrect = (id: number | string) => {
        if (isMultipleChoice) {
            setOptions(options.map((opt) => (opt.id === id ? { ...opt, is_correct: !opt.is_correct } : opt)));
        } else {
            setOptions(options.map((opt) => ({ ...opt, is_correct: opt.id === id })));
        }
    };

    const handleSave = () => {
        if (!question.trim()) {
            notifyError(t('poll.empty_question'));
            return;
        }
        if (options.some((opt) => !opt.text.trim())) {
            notifyError(t('poll.empty_option'));
            return;
        }
        if (isQuiz && !options.some((opt) => opt.is_correct)) {
            notifyError(t('poll.no_correct_option'));
            return;
        }
        if (isQuiz && explanation.length > 255) {
            notifyError(t('poll.explanation_too_long'));
            return;
        }

        const pollData: PollDraftData = {
            question: question.trim(),
            type: isQuiz ? 'quiz' : 'regular',
            is_anonymous: isAnonymous,
            is_multiple_choice: isMultipleChoice,
            can_change_vote: canChangeVote,
            explanation: isQuiz && explanation.trim() ? explanation.trim() : null,
            options: options.map((opt, index) => ({
                id: index + 1,
                text: opt.text.trim(),
                ...(isQuiz ? { is_correct: Boolean(opt.is_correct) } : {}),
            })),
        };

        onSave(pollData);
    };

    return (
        <div className="flex flex-col gap-[10px] font-tahoma text-[11px] text-text-main">
            <div className="border border-border bg-bg-page">
                <div className="bg-[#DAE2E8] dark:bg-bg-box border-b border-border px-[10px] py-[5px] flex items-center justify-between">
                    <span className="font-bold text-[#2B587A] dark:text-theme-link">
                        {t('common.poll')}
                    </span>
                    <span className="text-[10px] text-[#607387] dark:text-text-muted tabular-nums">
                        {question.length}/255
                    </span>
                </div>
                <div className="p-[10px]">
                    <Input
                        placeholder={t('poll.question_placeholder')}
                        value={question}
                        onChange={(e: ChangeEvent<HTMLInputElement>) => setQuestion(e.target.value)}
                        maxLength={255}
                    />
                </div>
            </div>

            <div className="border border-border bg-bg-page">
                <div className="bg-[#DAE2E8] dark:bg-bg-box border-b border-border px-[10px] py-[5px] flex items-center justify-between">
                    <span className="font-bold text-[#2B587A] dark:text-theme-link">
                        {t('poll.option')}
                    </span>
                    <span className="text-[10px] text-[#607387] dark:text-text-muted tabular-nums">
                        {options.length}/16
                    </span>
                </div>

                <div className="p-[10px] flex flex-col gap-[6px]">
                    {options.map((option, index) => (
                        <div key={option.id} className="flex items-center gap-[8px]">
                            <span className="w-[18px] text-right text-[11px] font-bold text-text-muted tabular-nums shrink-0">
                                {index + 1}.
                            </span>

                            {isQuiz && (
                                <input
                                    type={isMultipleChoice ? 'checkbox' : 'radio'}
                                    checked={Boolean(option.is_correct)}
                                    onChange={() => handleSetCorrect(option.id)}
                                    title={t('poll.mark_correct')}
                                    className="cursor-pointer w-[14px] h-[14px] m-0 accent-[#45688E] dark:accent-theme-link shrink-0"
                                />
                            )}

                            <div className="flex-1 min-w-0">
                                <Input
                                    placeholder={`${t('poll.option')} ${index + 1}`}
                                    value={option.text}
                                    onChange={(e: ChangeEvent<HTMLInputElement>) =>
                                        handleOptionChange(option.id, e.target.value)
                                    }
                                    maxLength={100}
                                />
                            </div>

                            <button
                                type="button"
                                onClick={() => handleRemoveOption(option.id)}
                                className="w-[22px] h-[22px] bg-transparent border border-transparent hover:border-border hover:bg-bg-box text-text-muted hover:text-theme-error cursor-pointer flex items-center justify-center shrink-0 transition-colors"
                                title={t('action.delete')}
                            >
                                <svg width="10" height="10" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.8">
                                    <path d="M2 2L10 10M10 2L2 10" />
                                </svg>
                            </button>
                        </div>
                    ))}

                    {options.length < 16 && (
                        <div className="pt-[4px] pl-[26px]">
                            <button
                                type="button"
                                onClick={handleAddOption}
                                className="bg-transparent border-none p-0 text-[11px] font-bold text-theme-link hover:underline cursor-pointer"
                            >
                                + {t('poll.add_option')}
                            </button>
                        </div>
                    )}
                </div>
            </div>

            <div className="border border-border bg-bg-page">
                <div className="bg-[#DAE2E8] dark:bg-bg-box border-b border-border px-[10px] py-[5px]">
                    <span className="font-bold text-[#2B587A] dark:text-theme-link">
                        {t('common.settings')}
                    </span>
                </div>

                <div className="p-[10px] flex flex-col gap-[7px]">
                    <label className="flex items-center gap-[8px] text-[11px] text-text-main cursor-pointer select-none">
                        <input
                            type="checkbox"
                            checked={isAnonymous}
                            onChange={(e) => setIsAnonymous(e.target.checked)}
                            className="cursor-pointer w-[13px] h-[13px] m-0 accent-[#45688E] dark:accent-theme-link"
                        />
                        <span>{t('poll.setting_anonymous')}</span>
                    </label>

                    <label className="flex items-center gap-[8px] text-[11px] text-text-main cursor-pointer select-none">
                        <input
                            type="checkbox"
                            checked={isMultipleChoice}
                            onChange={(e) => {
                                setIsMultipleChoice(e.target.checked);
                                if (!e.target.checked && isQuiz) {
                                    setOptions(options.map((opt) => ({ ...opt, is_correct: false })));
                                }
                            }}
                            className="cursor-pointer w-[13px] h-[13px] m-0 accent-[#45688E] dark:accent-theme-link"
                        />
                        <span>{t('poll.setting_multiple')}</span>
                    </label>

                    <label className="flex items-center gap-[8px] text-[11px] text-text-main cursor-pointer select-none">
                        <input
                            type="checkbox"
                            checked={canChangeVote}
                            onChange={(e) => setCanChangeVote(e.target.checked)}
                            className="cursor-pointer w-[13px] h-[13px] m-0 accent-[#45688E] dark:accent-theme-link"
                        />
                        <span>{t('poll.setting_revote')}</span>
                    </label>

                    <label className="flex items-center gap-[8px] text-[11px] cursor-pointer select-none text-[#2B587A] dark:text-theme-link font-bold">
                        <input
                            type="checkbox"
                            checked={isQuiz}
                            onChange={(e) => setIsQuiz(e.target.checked)}
                            className="cursor-pointer w-[13px] h-[13px] m-0 accent-[#45688E] dark:accent-theme-link"
                        />
                        <span>{t('poll.setting_quiz')}</span>
                    </label>

                    {isQuiz && (
                        <div className="pt-[4px] border-t border-border mt-[2px]">
                            <Textarea
                                placeholder={t('poll.explanation_placeholder')}
                                value={explanation}
                                onChange={(e: ChangeEvent<HTMLTextAreaElement>) => setExplanation(e.target.value)}
                                maxLength={255}
                                className="!min-h-[56px]"
                            />
                        </div>
                    )}
                </div>
            </div>

            <div className="flex justify-end gap-[8px] pt-[10px] border-t border-border">
                <Button type="button" variant="secondary" onClick={onCancel}>
                    {t('action.cancel')}
                </Button>
                <Button type="button" onClick={handleSave}>
                    {t('action.save')}
                </Button>
            </div>
        </div>
    );
}
