import { useTranslation } from 'react-i18next';
import Button from '@ui/Button';
import { useClientSettings } from '@/hooks/useClientSettings';

const LIMIT_PRESETS = [6, 12, 24, 36, 0] as const;

export default function InterfaceMediaSettings() {
    const { t } = useTranslation();
    const { settings, updateSettings, resetSettings } = useClientSettings();

    return (
        <div className="bg-bg-box border border-border p-[15px] shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
            <div className="flex items-center justify-between border-b border-border pb-[8px] mb-[12px]">
                <div>
                    <h2 className="m-0 text-[13px] font-bold text-theme-link">
                        {t('settings.interface_media_title')}
                    </h2>
                </div>

                <Button variant="secondary" onClick={resetSettings}>
                    {t('action.reset')}
                </Button>
            </div>

            <div className="flex flex-col gap-[12px] text-[11px]">
                <label className="flex items-start gap-[8px] cursor-pointer p-[8px] bg-bg-page border border-border">
                    <input
                        type="checkbox"
                        checked={settings.autoplayAnimatedStickers}
                        onChange={(e) =>
                            updateSettings({ autoplayAnimatedStickers: e.target.checked })
                        }
                        className="mt-[2px] cursor-pointer"
                    />
                    <div>
                        <div className="font-bold text-text-main">
                            {t('settings.autoplay_animated_stickers')}
                        </div>
                        <div className="text-[10px] text-text-muted mt-[2px]">
                            {t('settings.autoplay_animated_stickers_desc')}
                        </div>
                    </div>
                </label>

                <label className="flex items-start gap-[8px] cursor-pointer p-[8px] bg-bg-page border border-border">
                    <input
                        type="checkbox"
                        checked={settings.playStickerOnHover}
                        onChange={(e) =>
                            updateSettings({ playStickerOnHover: e.target.checked })
                        }
                        className="mt-[2px] cursor-pointer"
                    />
                    <div>
                        <div className="font-bold text-text-main">
                            {t('settings.play_sticker_on_hover')}
                        </div>
                        <div className="text-[10px] text-text-muted mt-[2px]">
                            {t('settings.play_sticker_on_hover_desc')}
                        </div>
                    </div>
                </label>

                <div className="p-[10px] bg-bg-page border border-border">
                    <div className="font-bold text-text-main mb-[4px]">
                        {t('settings.max_concurrent_animated_stickers')}
                    </div>
                    <div className="text-[10px] text-text-muted mb-[8px]">
                        {t('settings.max_concurrent_animated_stickers_desc')}
                    </div>

                    <div className="flex flex-wrap items-center gap-[6px]">
                        {LIMIT_PRESETS.map((preset) => {
                            const isActive = settings.maxConcurrentAnimatedStickers === preset;
                            return (
                                <button
                                    key={preset}
                                    type="button"
                                    disabled={!settings.autoplayAnimatedStickers}
                                    onClick={() =>
                                        updateSettings({ maxConcurrentAnimatedStickers: preset })
                                    }
                                    className={`px-[8px] py-[4px] text-[10px] font-bold border cursor-pointer disabled:opacity-50 ${
                                        isActive
                                            ? 'bg-theme-brand border-theme-brand text-white'
                                            : 'bg-bg-box border-border text-text-main hover:border-theme-link'
                                    }`}
                                >
                                    {preset === 0
                                        ? t('settings.unlimited_animations')
                                        : `${preset}`}
                                </button>
                            );
                        })}

                        <div className="flex items-center gap-[4px] ml-auto">
                            <span className="text-[10px] text-text-muted">
                                {t('settings.custom_limit')}:
                            </span>
                            <input
                                type="number"
                                min={0}
                                max={200}
                                disabled={!settings.autoplayAnimatedStickers}
                                value={settings.maxConcurrentAnimatedStickers}
                                onChange={(e) =>
                                    updateSettings({
                                        maxConcurrentAnimatedStickers: Math.max(
                                            0,
                                            Math.min(200, Math.floor(Number(e.target.value) || 0))
                                        ),
                                    })
                                }
                                className="w-[64px] border border-input-border bg-input-bg px-[6px] py-[3px] text-[11px] text-text-main outline-none focus:border-theme-link disabled:opacity-50"
                            />
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}