import {
    useContext,
    useState,
    useEffect,
    memo,
    useRef,
    type MouseEvent,
    type RefObject,
} from 'react';
import { useNavigate } from 'react-router';
import { useTranslation } from 'react-i18next';
import { AudioContext } from '@context/AudioContext';
import { useSocket } from '@context/SocketContext';
import { formatFileSize } from '@utils/upload';
import ProcessingSkeleton from '@features/post/components/content/ProcessingSkeleton';

export interface AudioDocument {
    id?: number | string;
    url?: string;
    file_url?: string;
    file_path?: string;
    cover_url?: string | null;
    file_name?: string;
    original_name?: string;
    name?: string;
    file_size?: number;
    size?: number;
    status?: 'processing' | 'ready' | 'failed' | string;
    post_id?: number | string | null;
    meta?: Record<string, unknown> | null;
}

export interface AudioSourceInfo {
    type: 'post' | 'chat' | string;
    id?: number | string;
    url?: string;
    name?: string;
}

export interface PlayableAudioTrack {
    id: number | string;
    file_url: string;
    url: string;
    original_name: string;
    file_name: string;
    file_size: number;
    cover_url: string | null;
    post_id: number | string | null;
}

export interface AudioTrackProps {
    doc: AudioDocument | null | undefined;
    sourceInfo?: AudioSourceInfo | null;
    onSourceClick?: (source: AudioSourceInfo | null) => void;
}

interface AudioContextShape {
    audioRef?: RefObject<HTMLAudioElement | null>;
    currentTrack?: Partial<PlayableAudioTrack> | null;
    isPlaying?: boolean;
    playTrack?: (track: PlayableAudioTrack, sourceInfo?: AudioSourceInfo | null) => void;
}

interface SocketLike {
    on: (event: string, listener: (payload: unknown) => void) => void;
    off: (event: string, listener: (payload: unknown) => void) => void;
}

interface SocketContextShape {
    socket?: SocketLike | null;
}

interface TrackProgressBarProps {
    audioRef: RefObject<HTMLAudioElement | null> | undefined;
    isActiveTrack: boolean;
}

const isAttachmentReadyPayload = (value: unknown): value is Partial<AudioDocument> => {
    return typeof value === 'object' && value !== null;
};

const MiniPlayIcon = () => (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
        <path d="M8 5v14l11-7z" />
    </svg>
);

const MiniPauseIcon = () => (
    <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
        <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" />
    </svg>
);

const TrackProgressBar = ({ audioRef, isActiveTrack }: TrackProgressBarProps) => {
    const [progress, setProgress] = useState<number>(0);
    const rafRef = useRef<number | null>(null);

    useEffect(() => {
        if (!isActiveTrack) {
            setProgress(0);
            return;
        }

        const audio = audioRef?.current;
        if (!audio) return;

        const updateProgress = () => {
            const hlsDur = audio.getAttribute('data-hls-duration');
            const duration =
                audio.duration && !Number.isNaN(audio.duration) && audio.duration !== Infinity
                    ? audio.duration
                    : hlsDur
                      ? parseFloat(hlsDur)
                      : 0;

            if (duration > 0 && !Number.isNaN(audio.currentTime)) {
                const currentPercent = (audio.currentTime / duration) * 100;
                setProgress(Math.min(100, Math.max(0, currentPercent)));
            } else {
                setProgress(0);
            }
        };

        const loop = () => {
            updateProgress();
            rafRef.current = requestAnimationFrame(loop);
        };

        const onPlay = () => {
            if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
            rafRef.current = requestAnimationFrame(loop);
        };

        const onPause = () => {
            if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
            updateProgress();
        };

        audio.addEventListener('timeupdate', updateProgress);
        audio.addEventListener('play', onPlay);
        audio.addEventListener('pause', onPause);
        audio.addEventListener('seeked', updateProgress);

        if (!audio.paused) {
            onPlay();
        } else {
            updateProgress();
        }

        return () => {
            if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
            audio.removeEventListener('timeupdate', updateProgress);
            audio.removeEventListener('play', onPlay);
            audio.removeEventListener('pause', onPause);
            audio.removeEventListener('seeked', updateProgress);
        };
    }, [audioRef, isActiveTrack]);

    if (!isActiveTrack) return null;

    return (
        <div className="w-full h-[3px] bg-border/40 overflow-hidden my-[2px] rounded-none">
            <div
                className="h-full bg-theme-brand rounded-none transition-all duration-75"
                style={{ width: `${progress}%` }}
            />
        </div>
    );
};

const AudioTrack = ({ doc, sourceInfo, onSourceClick }: AudioTrackProps) => {
    const navigate = useNavigate();
    const rawAudioContext = useContext(AudioContext) as unknown as AudioContextShape | null;
    const audioRef = rawAudioContext?.audioRef;
    const currentTrack = rawAudioContext?.currentTrack ?? null;
    const isPlaying = Boolean(rawAudioContext?.isPlaying);
    const playTrack = rawAudioContext?.playTrack;

    const socketContext = useSocket() as unknown as SocketContextShape | null;
    const socket = socketContext?.socket ?? null;
    const { t } = useTranslation();

    const [trackData, setTrackData] = useState<AudioDocument | null | undefined>(doc);

    useEffect(() => {
        if (!doc) {
            setTrackData(doc);
            return;
        }
        setTrackData((prev) => {
            if (prev && prev.id === doc.id && prev.status === 'ready' && doc.status === 'processing') {
                return prev;
            }
            return doc;
        });
    }, [doc]);

    useEffect(() => {
        if (!socket || trackData?.status !== 'processing') return;

        const handleReady = (rawPayload: unknown) => {
            if (!isAttachmentReadyPayload(rawPayload)) return;
            if (rawPayload.id !== undefined && rawPayload.id === trackData.id) {
                const nextUrl = rawPayload.file_url || rawPayload.url;
                setTrackData((prev) => {
                    if (!prev) return prev;
                    return {
                        ...prev,
                        status: rawPayload.status || 'ready',
                        file_path: rawPayload.file_path ?? prev.file_path,
                        file_url: nextUrl || prev.file_url,
                        url: nextUrl || prev.url,
                        cover_url: rawPayload.cover_url ?? prev.cover_url,
                        file_name: rawPayload.file_name ?? prev.file_name,
                        original_name: rawPayload.original_name ?? prev.original_name,
                        file_size: rawPayload.file_size || prev.file_size || rawPayload.size,
                        meta: rawPayload.meta ?? prev.meta,
                    };
                });
            }
        };

        socket.on('attachment.ready', handleReady);
        return () => {
            socket.off('attachment.ready', handleReady);
        };
    }, [socket, trackData?.id, trackData?.status]);

    if (!trackData) return null;

    const trackUrl = trackData.file_url || trackData.url || '';
    const trackName = trackData.original_name || trackData.file_name || trackData.name || 'Audio Track';
    const trackSize = trackData.file_size || trackData.size || 0;
    const status = trackData.status || (trackUrl ? 'ready' : 'processing');

    const isReady = status === 'ready' || trackUrl.includes('.m3u8');
    const isProcessing = status === 'processing' && !isReady;
    const isFailed = status === 'failed';

    if (isProcessing) {
        return <ProcessingSkeleton type="audio" doc={trackData} />;
    }

    if (isFailed) {
        return (
            <div className="flex items-center py-[4px] px-[8px] text-theme-error text-[11px] italic bg-theme-error/10 border border-theme-error/20 rounded-none">
                {t('post.audio_processing_failed')}
            </div>
        );
    }

    const isActiveTrack = Boolean(
        currentTrack &&
            (currentTrack.id === trackData.id ||
                currentTrack.url === trackUrl ||
                currentTrack.file_url === trackUrl)
    );

    const handlePlayClick = (e: MouseEvent<HTMLButtonElement>) => {
        e.stopPropagation();
        playTrack?.(
            {
                id: trackData.id || trackUrl,
                file_url: trackUrl,
                url: trackUrl,
                original_name: trackName,
                file_name: trackName,
                file_size: trackSize,
                cover_url: trackData.cover_url || null,
                post_id: trackData.post_id || null,
            },
            sourceInfo
        );
    };

    const handleTitleClick = (e: MouseEvent<HTMLSpanElement>) => {
        e.stopPropagation();
        const source: AudioSourceInfo | null =
            sourceInfo ||
            (trackData.post_id
                ? { type: 'post', id: trackData.post_id, url: `/post/${trackData.post_id}` }
                : null);

        if (onSourceClick) {
            onSourceClick(source);
            return;
        }

        if (source?.url) {
            navigate(source.url);
        } else if (source?.type === 'post' && source.id) {
            navigate(`/post/${source.id}`);
        } else if (source?.type === 'chat' && source.id) {
            navigate(`/messages/${source.id}`);
        } else if (trackData.post_id) {
            navigate(`/post/${trackData.post_id}`);
        }
    };

    return (
        <div
            className={`w-full flex items-center p-[6px] border rounded-none transition-colors ${
                isActiveTrack ? 'bg-bg-box border-theme-brand' : 'bg-bg-page border-border hover:border-theme-brand/60'
            }`}
        >
            <button
                type="button"
                className={`w-[36px] h-[36px] shrink-0 relative border flex items-center justify-center cursor-pointer outline-none rounded-none p-0 group/cover overflow-hidden mr-[8px] ${
                    isActiveTrack
                        ? 'border-theme-brand text-white'
                        : 'border-border bg-bg-box text-theme-brand hover:border-theme-brand'
                }`}
                onClick={handlePlayClick}
            >
                {trackData.cover_url ? (
                    <>
                        <img
                            src={trackData.cover_url}
                            alt="cover"
                            className="w-full h-full object-cover block rounded-none"
                        />
                        <div
                            className={`absolute inset-0 flex items-center justify-center bg-black/60 text-white transition-opacity ${
                                isActiveTrack && isPlaying
                                    ? 'opacity-100'
                                    : 'opacity-0 group-hover/cover:opacity-100'
                            }`}
                        >
                            {isActiveTrack && isPlaying ? <MiniPauseIcon /> : <MiniPlayIcon />}
                        </div>
                    </>
                ) : (
                    <div
                        className={`flex items-center justify-center w-full h-full ${
                            isActiveTrack
                                ? 'bg-theme-brand text-white'
                                : 'bg-bg-box text-text-muted hover:text-theme-brand'
                        }`}
                    >
                        {isActiveTrack && isPlaying ? <MiniPauseIcon /> : <MiniPlayIcon />}
                    </div>
                )}
            </button>

            <div className="flex flex-col min-w-0 flex-1 justify-center">
                <span
                    className={`text-[11px] font-bold truncate cursor-pointer hover:underline ${
                        isActiveTrack ? 'text-theme-brand' : 'text-text-main hover:text-theme-brand'
                    }`}
                    title={trackName}
                    onClick={handleTitleClick}
                >
                    {trackName}
                </span>

                <TrackProgressBar audioRef={audioRef} isActiveTrack={isActiveTrack} />

                <span className="text-[9px] text-text-muted mt-[1px]">
                    {trackSize > 0 ? formatFileSize(trackSize) : ''}
                </span>
            </div>
        </div>
    );
};

export default memo(
    AudioTrack,
    (prev, next) =>
        (prev.doc?.id || prev.doc?.url) === (next.doc?.id || next.doc?.url) &&
        prev.doc?.status === next.doc?.status &&
        prev.doc?.meta === next.doc?.meta
);