import { useRef, useState, type ChangeEvent } from 'react';
import { useTranslation } from 'react-i18next';
import type { FieldErrors, UseFormRegister } from 'react-hook-form';
import type { StickerItem } from '@/types/sticker';

export interface StickerPackFormValues {
    title: string;
    description: string;
    is_published: boolean;
    cover?: File | null;
    cover_sticker_id?: number | string | null;
}

export interface StickerPackSettingsProps {
    register: UseFormRegister<StickerPackFormValues>;
    errors: FieldErrors<StickerPackFormValues>;
    titleValue: string;
    descriptionValue: string;
    isPublishedValue: boolean;
    coverPreview: string | null;
    stickers?: StickerItem[];
    onCoverSelect: (file: File) => void;
    onCoverStickerSelect?: (sticker: StickerItem) => void;
}

export default function StickerPackSettings({
    register,
    errors,
    titleValue,
    descriptionValue,
    isPublishedValue,
    coverPreview,
    stickers = [],
    onCoverSelect,
    onCoverStickerSelect,
}: StickerPackSettingsProps) {
    const { t } = useTranslation();
    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const [isPickerOpen, setIsPickerOpen] = useState<boolean>(false);

    const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (file) {
            setIsPickerOpen(false);
            onCoverSelect(file);
        }
    };

    const isCatalogReady = Boolean(coverPreview) && stickers.length >= 5;

    return (
        <div className="flex flex-col gap-[12px]">
            <div className="flex flex-col sm:flex-row gap-[16px]">
                <div className="flex-1 flex flex-col gap-[12px]">
                    <div>
                        <div className="flex items-center justify-between mb-[4px]">
                            <label className="text-[11px] font-bold text-theme-link">
                                {t('stickers.pack_title')}:
                            </label>
                            <span className="text-[10px] text-text-muted">
                                {titleValue.length}/50
                            </span>
                        </div>
                        <input
                            type="text"
                            {...register('title')}
                            placeholder={t('stickers.pack_title_placeholder')}
                            className="w-full border border-input-border bg-input-bg px-[8px] py-[6px] text-[11px] text-text-main outline-none focus:border-theme-link shadow-[inset_0_1px_3px_rgba(0,0,0,0.08)]"
                            maxLength={50}
                        />
                        {errors.title?.message && (
                            <span className="block text-theme-error text-[10px] mt-[4px]">
                                {t(errors.title.message)}
                            </span>
                        )}
                    </div>

                    <div>
                        <div className="flex items-center justify-between mb-[4px]">
                            <label className="text-[11px] font-bold text-theme-link">
                                {t('stickers.pack_description')}:
                            </label>
                            <span className="text-[10px] text-text-muted">
                                {descriptionValue.length}/64
                            </span>
                        </div>
                        <textarea
                            {...register('description')}
                            rows={2}
                            maxLength={64}
                            placeholder={t('stickers.pack_description_placeholder')}
                            className="w-full border border-input-border bg-input-bg px-[8px] py-[6px] text-[11px] text-text-main outline-none focus:border-theme-link shadow-[inset_0_1px_3px_rgba(0,0,0,0.08)] resize-y font-tahoma"
                        />
                        {errors.description?.message && (
                            <span className="block text-theme-error text-[10px] mt-[4px]">
                                {t(errors.description.message)}
                            </span>
                        )}
                    </div>

                    <label className="flex items-start gap-[8px] p-[8px] bg-bg-page border border-border text-[11px] text-text-main cursor-pointer select-none">
                        <input
                            type="checkbox"
                            {...register('is_published')}
                            className="mt-[2px] accent-theme-link"
                        />
                        <span className="flex flex-col">
                            <span className="font-bold">{t('stickers.publish_in_catalog')}</span>
                            <span className="text-[10px] text-text-muted mt-[1px]">
                                {t('stickers.publish_in_catalog_hint')}
                            </span>
                        </span>
                    </label>

                    {isPublishedValue && !isCatalogReady && (
                        <div className="px-[8px] py-[6px] bg-bg-page border border-theme-warning/60 text-[10px] text-text-muted">
                            {t('stickers.catalog_requirements_notice', {
                                count: stickers.length,
                                min: 5,
                            })}
                        </div>
                    )}
                </div>

                <div className="w-full sm:w-[144px] flex flex-col items-center sm:border-l sm:border-border sm:pl-[16px]">
                    <div className="text-[11px] font-bold text-theme-link mb-[6px] w-full text-center">
                        {t('stickers.cover')}:
                    </div>
                    <button
                        type="button"
                        className="w-[104px] h-[104px] border border-dashed border-border bg-bg-page hover:border-theme-link hover:bg-nav-hover cursor-pointer p-[3px] flex flex-col items-center justify-center transition-colors"
                        onClick={() => fileInputRef.current?.click()}
                        title={t('stickers.click_to_upload_cover')}
                    >
                        {coverPreview ? (
                            <img
                                src={coverPreview}
                                alt="Cover"
                                className="w-full h-full object-cover border border-border"
                            />
                        ) : (
                            <>
                                <span className="text-[28px] text-theme-link opacity-70 leading-none font-bold">
                                    +
                                </span>
                                <span className="text-[9px] text-text-muted mt-[4px] text-center px-[4px]">
                                    PNG / WEBP
                                </span>
                            </>
                        )}
                    </button>

                    {stickers.length > 0 && onCoverStickerSelect && (
                        <button
                            type="button"
                            onClick={() => setIsPickerOpen((prev) => !prev)}
                            className="mt-[6px] w-full px-[6px] py-[3px] text-[10px] font-bold bg-bg-page border border-border hover:border-theme-link text-theme-link cursor-pointer text-center"
                        >
                            {t('stickers.choose_cover_from_stickers')}
                        </button>
                    )}

                    <input
                        type="file"
                        ref={fileInputRef}
                        onChange={handleFileChange}
                        accept="image/png,image/webp"
                        className="hidden"
                    />
                </div>
            </div>

            {isPickerOpen && stickers.length > 0 && onCoverStickerSelect && (
                <div className="p-[8px] bg-bg-page border border-border">
                    <div className="flex items-center justify-between mb-[6px] text-[10px]">
                        <span className="font-bold text-theme-link">
                            {t('stickers.select_sticker_as_cover')}
                        </span>
                        <button
                            type="button"
                            onClick={() => setIsPickerOpen(false)}
                            className="bg-transparent border-none text-text-muted hover:text-text-main cursor-pointer"
                        >
                            ✖
                        </button>
                    </div>
                    <div className="grid grid-cols-6 sm:grid-cols-10 gap-[4px] max-h-[120px] overflow-y-auto">
                        {stickers.map((sticker) => (
                            <button
                                key={sticker.id}
                                type="button"
                                onClick={() => {
                                    onCoverStickerSelect(sticker);
                                    setIsPickerOpen(false);
                                }}
                                title={`:${sticker.shortcode}:`}
                                className="aspect-square p-[3px] bg-bg-box border border-border hover:border-theme-link flex items-center justify-center cursor-pointer"
                            >
                                <img
                                    src={sticker.url}
                                    alt={sticker.shortcode}
                                    className="max-w-full max-h-full object-contain"
                                />
                            </button>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
}