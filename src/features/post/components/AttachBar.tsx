import { useState, useRef, type ChangeEvent } from 'react';
import { useTranslation } from 'react-i18next';
import useOnClickOutside from '@components/editor/hooks/useOnClickOutside';
import { AttachIcon, ImageIcon, VideoIcon, AudioIcon, DocumentIcon, PollIcon } from '@ui/Icons';
import { ACCEPT_ATTRS } from '@utils/fileTypes';

export interface AttachBarProps {
    onFileSelect: (e: ChangeEvent<HTMLInputElement>) => void;
    onAddPoll?: () => void;
    hasPoll?: boolean;
    direction?: 'down' | 'up';
}

export default function AttachBar({
    onFileSelect,
    onAddPoll,
    hasPoll = false,
    direction = 'down',
}: AttachBarProps) {
    const { t } = useTranslation();
    const [isOpen, setIsOpen] = useState<boolean>(false);
    const ref = useRef<HTMLDivElement>(null);

    useOnClickOutside(ref, () => setIsOpen(false));

    const handleInput = (e: ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files.length > 0) {
            onFileSelect(e);
        }
        e.target.value = '';
        setIsOpen(false);
    };

    const mediaOptions = [
        {
            key: 'image',
            label: t('editor.attach_image'),
            accept: ACCEPT_ATTRS.image,
            icon: <ImageIcon width={15} height={15} />,
        },
        {
            key: 'video',
            label: t('editor.attach_video'),
            accept: ACCEPT_ATTRS.video,
            icon: <VideoIcon width={15} height={15} />,
        },
        {
            key: 'audio',
            label: t('editor.attach_audio'),
            accept: ACCEPT_ATTRS.audio,
            icon: <AudioIcon width={15} height={15} />,
        },
        {
            key: 'document',
            label: t('editor.attach_document'),
            accept: ACCEPT_ATTRS.document,
            icon: <DocumentIcon width={15} height={15} />,
        },
    ];

    const dropdownPositionClass =
        direction === 'up' ? 'bottom-[100%] mb-[6px]' : 'top-[100%] mt-[6px]';

    return (
        <div className="relative flex items-center font-tahoma" ref={ref}>
            <button
                type="button"
                aria-expanded={isOpen}
                aria-haspopup="menu"
                aria-label={t('action.attach')}
                className={`w-[28px] h-[28px] rounded-[2px] border cursor-pointer flex items-center justify-center outline-none transition-colors ${
                    isOpen
                        ? 'text-theme-link bg-theme-link/10 border-theme-link/35'
                        : 'text-text-muted bg-transparent border-transparent hover:text-theme-link hover:bg-bg-page hover:border-border'
                }`}
                onClick={() => setIsOpen((prev) => !prev)}
                title={t('action.attach')}
            >
                <AttachIcon width={17} height={17} />
            </button>

            {isOpen && (
                <div
                    role="menu"
                    className={`absolute ${dropdownPositionClass} left-0 bg-bg-box border border-border rounded-[2px] shadow-[0_6px_18px_rgba(0,0,0,0.28)] flex flex-col min-w-[185px] py-[4px] z-[100]`}
                >
                    {mediaOptions.map((item) => (
                        <label
                            key={item.key}
                            role="menuitem"
                            className="group flex items-center gap-[9px] px-[10px] py-[6px] text-[11px] text-text-main hover:bg-bg-page hover:text-theme-link cursor-pointer transition-colors select-none"
                        >
                            <input
                                type="file"
                                multiple
                                className="hidden"
                                onChange={handleInput}
                                accept={item.accept}
                            />
                            <span className="w-[16px] h-[16px] flex items-center justify-center shrink-0 text-text-muted group-hover:text-theme-link transition-colors">
                                {item.icon}
                            </span>
                            <span className="truncate font-normal">{item.label}</span>
                        </label>
                    ))}

                    {onAddPoll && !hasPoll && (
                        <>
                            <div className="h-[1px] bg-border my-[4px]" />
                            <button
                                type="button"
                                role="menuitem"
                                className="group w-full text-left px-[10px] py-[6px] flex items-center gap-[9px] outline-none cursor-pointer border-none bg-transparent whitespace-nowrap transition-colors text-[11px] text-text-main hover:bg-bg-page hover:text-theme-link"
                                onClick={() => {
                                    onAddPoll();
                                    setIsOpen(false);
                                }}
                            >
                                <span className="w-[16px] h-[16px] flex items-center justify-center shrink-0 text-text-muted group-hover:text-theme-link transition-colors">
                                    <PollIcon width={15} height={15} />
                                </span>
                                <span className="truncate">{t('poll.add_poll')}</span>
                            </button>
                        </>
                    )}
                </div>
            )}
        </div>
    );
}