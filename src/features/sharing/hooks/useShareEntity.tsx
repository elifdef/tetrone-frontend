import { lazy, Suspense, useCallback, useState, type ReactNode } from 'react';
import type { PostEntity, ShareableEntityInput } from '@features/post/types/post';
import type { SpacePost } from '@/types/space';
import type { ShareModalTab } from '../components/ShareEntityModal';

const ShareEntityModal = lazy(() => import('../components/ShareEntityModal'));

export interface ShareEntityTarget extends ShareableEntityInput {
    titlePreview?: string;
    wallPreview?: ReactNode;
    post?: PostEntity | null;
    onRepostSuccess?: (createdPost?: SpacePost) => void;
}

interface ShareModalState {
    target: ShareEntityTarget;
    tab: ShareModalTab;
}

export function useShareEntity() {
    const [shareState, setShareState] = useState<ShareModalState | null>(null);

    const openShareModal = useCallback(
        (target: ShareEntityTarget, tab: ShareModalTab = 'chat') => {
            setShareState({ target, tab });
        },
        []
    );

    const closeShareModal = useCallback(() => {
        setShareState(null);
    }, []);

    const openShareToChat = useCallback((target: ShareEntityTarget) => {
        setShareState({ target, tab: 'chat' });
    }, []);

    const openShareToWall = useCallback((target: ShareEntityTarget) => {
        setShareState({ target, tab: 'wall' });
    }, []);

    const shareModals = (
        <Suspense fallback={null}>
            {shareState && (
                <ShareEntityModal
                    isOpen
                    onClose={closeShareModal}
                    initialTab={shareState.tab}
                    shareable={{
                        type: shareState.target.type,
                        id: shareState.target.id,
                    }}
                    post={shareState.target.post ?? null}
                    titlePreview={shareState.target.titlePreview}
                    wallPreview={shareState.target.wallPreview ?? null}
                    onRepostSuccess={shareState.target.onRepostSuccess}
                />
            )}
        </Suspense>
    );

    return {
        isShareOpen: shareState !== null,
        openShareModal,
        closeShareModal,
        openShareToChat,
        closeShareToChat: closeShareModal,
        openShareToWall,
        closeShareToWall: closeShareModal,
        shareModals,
    };
}