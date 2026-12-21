import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { useShareEntity } from '../hooks/useShareEntity';

vi.mock('../components/ShareEntityModal', () => ({
    default: (props: {
        isOpen: boolean;
        onClose: () => void;
        initialTab?: 'chat' | 'wall';
        shareable?: { type: string; id: string | number } | null;
        titlePreview?: string;
        wallPreview?: React.ReactNode;
        post?: { id: string | number } | null;
    }) => (
        <div
            data-testid="share-entity-modal"
            data-tab={props.initialTab ?? ''}
            data-type={props.shareable?.type ?? ''}
            data-id={String(props.shareable?.id ?? '')}
            data-preview={props.titlePreview ?? ''}
            data-post-id={props.post ? String(props.post.id) : ''}
        >
            <span data-testid="share-wall-preview">{props.wallPreview}</span>
            <button type="button" onClick={props.onClose}>
                close-share-modal
            </button>
        </div>
    ),
}));

function ShareHarness() {
    const { openShareToChat, openShareToWall, shareModals } = useShareEntity();

    return (
        <div>
            <button
                type="button"
                onClick={() =>
                    openShareToChat({
                        type: 'space',
                        id: 'dev_club',
                        titlePreview: 'Dev Club',
                    })
                }
            >
                open-share-chat
            </button>
            <button
                type="button"
                onClick={() =>
                    openShareToWall({
                        type: 'sticker_pack',
                        id: 'funny_pack',
                        wallPreview: <span>Funny pack preview</span>,
                    })
                }
            >
                open-share-wall
            </button>
            <button
                type="button"
                onClick={() =>
                    openShareToChat({
                        type: 'post',
                        id: 'p-42',
                        post: { id: 'p-42' },
                    })
                }
            >
                open-share-post
            </button>
            {shareModals}
        </div>
    );
}

describe('useShareEntity', () => {
    it('opens ShareEntityModal on the chat tab and closes it', async () => {
        render(<ShareHarness />);

        fireEvent.click(screen.getByText('open-share-chat'));

        const modal = await screen.findByTestId('share-entity-modal');
        expect(modal).toHaveAttribute('data-tab', 'chat');
        expect(modal).toHaveAttribute('data-type', 'space');
        expect(modal).toHaveAttribute('data-id', 'dev_club');
        expect(modal).toHaveAttribute('data-preview', 'Dev Club');

        fireEvent.click(screen.getByText('close-share-modal'));
        await waitFor(() => {
            expect(screen.queryByTestId('share-entity-modal')).not.toBeInTheDocument();
        });
    });

    it('opens ShareEntityModal on the wall tab with preview and closes it', async () => {
        render(<ShareHarness />);

        fireEvent.click(screen.getByText('open-share-wall'));

        const modal = await screen.findByTestId('share-entity-modal');
        expect(modal).toHaveAttribute('data-tab', 'wall');
        expect(modal).toHaveAttribute('data-type', 'sticker_pack');
        expect(modal).toHaveAttribute('data-id', 'funny_pack');
        expect(screen.getByTestId('share-wall-preview')).toHaveTextContent('Funny pack preview');

        fireEvent.click(screen.getByText('close-share-modal'));
        await waitFor(() => {
            expect(screen.queryByTestId('share-entity-modal')).not.toBeInTheDocument();
        });
    });

    it('forwards post object for post sharing targets', async () => {
        render(<ShareHarness />);

        fireEvent.click(screen.getByText('open-share-post'));

        const modal = await screen.findByTestId('share-entity-modal');
        expect(modal).toHaveAttribute('data-tab', 'chat');
        expect(modal).toHaveAttribute('data-post-id', 'p-42');
    });
});