import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { SearchIcon } from '@ui/Icons';
import Input from '@ui/Input';

const searchSchema = z.object({
    query: z.string().optional(),
});

type SearchFormValues = z.infer<typeof searchSchema>;

export type CatalogSortOption =
    | '-installed_by_users_count'
    | '-created_at'
    | 'title'
    | '-stickers_count';

export interface StickerSearchBarProps {
    initialValue?: string;
    sortValue?: CatalogSortOption;
    onSearch: (query: string) => void;
    onSortChange?: (sort: CatalogSortOption) => void;
}

export default function StickerSearchBar({
    initialValue = '',
    sortValue = '-installed_by_users_count',
    onSearch,
    onSortChange,
}: StickerSearchBarProps) {
    const { t } = useTranslation();

    const { register, handleSubmit, setValue, watch } = useForm<SearchFormValues>({
        resolver: zodResolver(searchSchema),
        defaultValues: { query: initialValue },
    });

    const currentQuery = watch('query') ?? '';

    useEffect(() => {
        setValue('query', initialValue);
    }, [initialValue, setValue]);

    const onSubmit = (data: SearchFormValues) => {
        onSearch(data.query?.trim() || '');
    };

    const handleClear = () => {
        setValue('query', '');
        onSearch('');
    };

    return (
        <form
            className="flex flex-col sm:flex-row gap-[8px] mb-[15px]"
            onSubmit={handleSubmit(onSubmit)}
        >
            <div className="relative flex-1 flex items-center">
                <div className="absolute left-[8px] text-text-muted flex items-center pointer-events-none">
                    <SearchIcon width={14} height={14} />
                </div>
                <Input
                    type="text"
                    className="w-full pl-[28px] pr-[26px] py-[5px] border border-input-border bg-input-bg text-text-main text-[11px] focus:outline-none focus:border-theme-link shadow-inner"
                    placeholder={t('stickers.search_placeholder')}
                    {...register('query')}
                />
                {currentQuery.length > 0 && (
                    <button
                        type="button"
                        onClick={handleClear}
                        aria-label={t('action.clear')}
                        className="absolute right-[6px] bg-transparent border-none text-text-muted hover:text-text-main cursor-pointer text-[12px] leading-none px-[4px]"
                    >
                        ×
                    </button>
                )}
            </div>

            {onSortChange && (
                <select
                    value={sortValue}
                    onChange={(e) => onSortChange(e.target.value as CatalogSortOption)}
                    aria-label={t('stickers.sort_label')}
                    className="border border-input-border bg-input-bg text-text-main text-[11px] px-[8px] py-[5px] outline-none focus:border-theme-link cursor-pointer"
                >
                    <option value="-installed_by_users_count">{t('stickers.sort_popular')}</option>
                    <option value="-created_at">{t('stickers.sort_newest')}</option>
                    <option value="-stickers_count">{t('stickers.sort_most_stickers')}</option>
                    <option value="title">{t('stickers.sort_alphabetical')}</option>
                </select>
            )}
        </form>
    );
}