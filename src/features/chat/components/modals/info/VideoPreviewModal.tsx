import { useTranslation } from 'react-i18next';
import Modal from '@components/modals/Modal';
import Button from '@ui/Button';
import VideoPlayer from '@ui/VideoPlayer';

export interface VideoPreviewItem {
    url: string;
    name?: string;
    mimeType?: string;
    messageId: string;
}

export interface VideoPreviewModalProps {
    video: VideoPreviewItem | null;
    onClose: () => void;
    onJumpToMessage?: (messageId: string) => void;
}

export default function VideoPreviewModal({
    video,
    onClose,
    onJumpToMessage,
}: VideoPreviewModalProps) {
    const { t } = useTranslation();

    if (!video) return null;

    const validMime = video.mimeType && video.mimeType.includes('/') ? video.mimeType : undefined;

    const footer = (
        <div className="flex items-center justify-between gap-[8px] w-full flex-wrap">
            <span className="text-[11px] text-text-muted truncate min-w-0 max-w-[380px]">
                {video.name || t('chat.info_modal.tab_videos')}
            </span>
            <div className="flex items-center gap-[6px] shrink-0">
                {onJumpToMessage && (
                    <Button
                        type="button"
                        variant="secondary"
                        onClick={() => onJumpToMessage(video.messageId)}
                    >
                        {t('chat.info_modal.jump_to_message')}
                    </Button>
                )}
                <Button type="button" variant="secondary" onClick={onClose}>
                    {t('action.close')}
                </Button>
            </div>
        </div>
    );

    return (
        <Modal
            isOpen={true}
            onClose={onClose}
            title={video.name || t('chat.info_modal.video_preview')}
            sizeClass="modal-lg"
            bodyClassName="p-[8px] bg-bg-page"
            footer={footer}
        >
            <div className="border border-border bg-black">
                <VideoPlayer src={video.url} type={validMime} provider="html5" />
            </div>
        </Modal>
    );
}