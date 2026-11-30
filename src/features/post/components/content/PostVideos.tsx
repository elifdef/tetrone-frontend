import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { useSocket } from '@context/SocketContext';
import VideoPlayer from '@ui/VideoPlayer';
import ProcessingSkeleton from './ProcessingSkeleton';
import { EyeOffIcon } from '@ui/Icons';

export interface VideoAttachment {
    id: number | string;
    url?: string;
    file_url?: string;
    file_path?: string;
    cover_url?: string | null;
    file_size?: number;
    status?: 'processing' | 'ready' | 'failed' | string;
    is_nsfw?: boolean;
    is_spoiler?: boolean;
    meta?: Record<string, unknown> | null;
}

export interface YouTubeVideoItem {
    id: string | number;
    videoId: string;
    isRemoved?: boolean;
}

export interface PostVideosProps {
    localVideos?: VideoAttachment[];
    youtubeVideos?: YouTubeVideoItem[];
}

interface ProtectedVideoProps {
    video: VideoAttachment;
    children: ReactNode;
}

interface LocalVideoItemProps {
    video: VideoAttachment | null | undefined;
}

interface SocketLike {
    on: (event: string, listener: (payload: unknown) => void) => void;
    off: (event: string, listener: (payload: unknown) => void) => void;
}

const isSocketLike = (value: unknown): value is SocketLike => {
    return (
        typeof value === 'object' &&
        value !== null &&
        'on' in value &&
        typeof value.on === 'function' &&
        'off' in value &&
        typeof value.off === 'function'
    );
};

const extractSocket = (ctx: unknown): SocketLike | null => {
    if (typeof ctx === 'object' && ctx !== null && 'socket' in ctx && isSocketLike(ctx.socket)) {
        return ctx.socket;
    }
    return null;
};

const isAttachmentReadyPayload = (value: unknown): value is Partial<VideoAttachment> => {
    return typeof value === 'object' && value !== null;
};

const ProtectedVideo = ({ video, children }: ProtectedVideoProps) => {
    const { t } = useTranslation();
    const [revealed, setRevealed] = useState<boolean>(false);

    const isHidden = Boolean(video.is_nsfw || video.is_spoiler) && !revealed;

    if (!isHidden) return <>{children}</>;

    return (
        <div
            className="relative w-full aspect-video bg-black flex flex-col items-center justify-center cursor-pointer group border border-border"
            onClick={() => setRevealed(true)}
        >
            {video.cover_url && (
                <img
                    src={video.cover_url}
                    className="absolute inset-0 w-full h-full object-cover blur-xl opacity-50 scale-110"
                    alt=""
                />
            )}

            <div className="relative z-10 flex flex-col items-center">
                {video.is_nsfw ? (
                    <div className="bg-theme-error px-[12px] py-[6px] rounded-[4px] font-bold text-[18px] shadow-lg mb-[10px] text-white">
                        {t('post.nsfw_badge')}
                    </div>
                ) : (
                    <div className="bg-[rgba(0,0,0,0.6)] p-[12px] rounded-[50%] mb-[10px] text-white">
                        <EyeOffIcon width={32} height={32} />
                    </div>
                )}
                <span className="text-[12px] font-bold uppercase tracking-wider text-white group-hover:underline">
                    {t('post.click_to_reveal')}
                </span>
            </div>
        </div>
    );
};

const LocalVideoItem = ({ video }: LocalVideoItemProps) => {
    const { t } = useTranslation();
    const socket = extractSocket(useSocket());
    const [videoData, setVideoData] = useState<VideoAttachment | null | undefined>(video);

    useEffect(() => {
        if (!video) {
            setVideoData(video);
            return;
        }
        setVideoData((prev) => {
            if (prev && prev.id === video.id && prev.status === 'ready' && video.status === 'processing') {
                return prev;
            }
            return video;
        });
    }, [video]);

    useEffect(() => {
        if (!socket || videoData?.status !== 'processing') return undefined;

        const handleReady = (rawPayload: unknown) => {
            if (!isAttachmentReadyPayload(rawPayload)) return;
            if (rawPayload.id !== undefined && rawPayload.id === videoData.id) {
                setVideoData((prev) => {
                    if (!prev) return prev;
                    return {
                        ...prev,
                        status: rawPayload.status || 'ready',
                        file_path: rawPayload.file_path ?? prev.file_path,
                        url: rawPayload.file_url || rawPayload.url || prev.url,
                        cover_url: rawPayload.cover_url ?? prev.cover_url,
                        file_size: rawPayload.file_size ?? prev.file_size,
                        meta: rawPayload.meta ?? prev.meta,
                    };
                });
            }
        };

        socket.on('attachment.ready', handleReady);
        return () => {
            socket.off('attachment.ready', handleReady);
        };
    }, [socket, videoData?.id, videoData?.status]);

    if (!videoData) return null;

    const videoUrl = videoData.url || videoData.file_url || '';
    const status = videoData.status || (videoUrl ? 'ready' : 'processing');
    const isReady = status === 'ready' || videoUrl.includes('.m3u8');

    if (status === 'failed') {
        return (
            <div className="relative w-full aspect-video bg-bg-box border border-border flex items-center justify-center p-[12px] text-[11px] text-theme-error">
                {t('code.ERR_UNKNOWN')}
            </div>
        );
    }

    if (status === 'processing' && !isReady) {
        return <ProcessingSkeleton type="media" />;
    }

    return (
        <ProtectedVideo video={videoData}>
            <div className="relative w-full bg-black border border-border overflow-hidden">
                <VideoPlayer src={videoUrl} poster={videoData.cover_url || ''} className="w-full" />
            </div>
        </ProtectedVideo>
    );
};

export default function PostVideos({ localVideos = [], youtubeVideos = [] }: PostVideosProps) {
    const visibleYouTube = youtubeVideos.filter((yt) => !yt.isRemoved);

    if (localVideos.length === 0 && visibleYouTube.length === 0) return null;

    return (
        <div className="flex flex-col gap-[8px] mt-[8px]">
            {localVideos.map((video) => (
                <LocalVideoItem key={`loc-${video.id}`} video={video} />
            ))}

            {visibleYouTube.map((yt) => (
                <div key={yt.id} className="relative w-full aspect-video border border-border bg-black">
                    <VideoPlayer src={yt.videoId} provider="youtube" />
                </div>
            ))}
        </div>
    );
}