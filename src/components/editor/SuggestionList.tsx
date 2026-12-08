import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

export interface StickerSuggestionItem {
    id: number | string;
    shortcode: string;
    url: string;
    src?: string;
    keywords?: string;
    pack_short_name?: string;
    packName?: string;
}

export interface SuggestionListHandle {
    onKeyDown: (props: { event: KeyboardEvent }) => boolean;
}

export interface SuggestionListProps {
    items: StickerSuggestionItem[];
    command: (item: StickerSuggestionItem) => void;
}

const SuggestionList = forwardRef<SuggestionListHandle, SuggestionListProps>((props, ref) => {
    const { t } = useTranslation();
    const [selectedIndex, setSelectedIndex] = useState(0);
    const listRef = useRef<HTMLDivElement | null>(null);

    const selectItem = (index: number) => {
        const item = props.items[index];
        if (item) props.command(item);
    };

    const upHandler = () => {
        if (!props.items.length) return;
        setSelectedIndex((prev) => (prev + props.items.length - 1) % props.items.length);
    };

    const downHandler = () => {
        if (!props.items.length) return;
        setSelectedIndex((prev) => (prev + 1) % props.items.length);
    };

    const enterHandler = () => selectItem(selectedIndex);

    useEffect(() => {
        setSelectedIndex(0);
    }, [props.items]);

    useEffect(() => {
        const activeEl = listRef.current?.querySelector<HTMLElement>(
            `[data-suggestion-index="${selectedIndex}"]`
        );
        activeEl?.scrollIntoView({ block: 'nearest' });
    }, [selectedIndex]);

    useImperativeHandle(ref, () => ({
        onKeyDown: ({ event }) => {
            if (event.key === 'ArrowUp') {
                upHandler();
                return true;
            }
            if (event.key === 'ArrowDown') {
                downHandler();
                return true;
            }
            if (event.key === 'Enter') {
                enterHandler();
                return true;
            }
            return false;
        },
    }));

    if (!props.items || props.items.length === 0) return null;

    return (
        <div className="bg-bg-box border border-border shadow-[0_6px_18px_rgba(0,0,0,0.3)] w-[240px] max-w-[90vw] z-[9999] font-tahoma text-[11px] overflow-hidden">
            <div className="px-[8px] py-[4px] bg-bg-page border-b border-border flex items-center justify-between text-[9px] text-text-muted">
                <span className="font-bold text-theme-link uppercase tracking-wider">
                    {t('stickers.stickers_list')}
                </span>
                <span>↑↓ · Enter</span>
            </div>

            <div
                ref={listRef}
                className="max-h-[210px] overflow-y-auto divide-y divide-border/50 custom-scrollbar"
            >
                {props.items.map((item, index) => {
                    const isSelected = index === selectedIndex;

                    return (
                        <button
                            key={item.id}
                            type="button"
                            data-suggestion-index={index}
                            onMouseEnter={() => setSelectedIndex(index)}
                            onClick={() => selectItem(index)}
                            className={`w-full text-left flex items-center gap-[8px] px-[8px] py-[5px] border-none cursor-pointer transition-colors ${
                                isSelected
                                    ? 'bg-nav-hover text-theme-link'
                                    : 'bg-bg-box text-text-main hover:bg-nav-hover/60'
                            }`}
                        >
                            <div className="w-[26px] h-[26px] shrink-0 bg-bg-page border border-border/60 p-[2px] flex items-center justify-center">
                                <img
                                    src={item.url || item.src}
                                    alt={item.shortcode}
                                    className="max-w-full max-h-full object-contain"
                                />
                            </div>

                            <div className="flex-1 min-w-0 flex flex-col">
                                <span
                                    className={`font-mono text-[11px] truncate ${
                                        isSelected ? 'font-bold text-theme-link' : 'text-text-main'
                                    }`}
                                >
                                    :{item.shortcode}:
                                </span>

                                {(item.keywords || item.pack_short_name) && (
                                    <span className="text-[9px] text-text-muted truncate">
                                        {item.keywords
                                            ? item.keywords
                                            : `:${item.pack_short_name}:`}
                                    </span>
                                )}
                            </div>
                        </button>
                    );
                })}
            </div>
        </div>
    );
});

SuggestionList.displayName = 'SuggestionList';
export default SuggestionList;