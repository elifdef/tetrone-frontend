import type { ReactElement } from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import PackCard from '../components/PackCard';
import CreateStickerPackModal from '../components/modals/CreateStickerPackModal';
import StickerPackModal from '../components/modals/StickerPackModal';
import StickerService from '@features/stickers/service/sticker.service';
import type { StickerPackItem } from '@/types/sticker';

vi.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: (key: string) => key,
    }),
}));

vi.mock('@app/providers/modal-context', () => ({
    useModal: () => ({
        openConfirm: vi.fn().mockResolvedValue(true),
        openPrompt: vi.fn().mockResolvedValue(null),
    }),
}));

vi.mock('@features/stickers/service/sticker.service', () => ({
    default: {
        createPack: vi.fn(),
        updatePack: vi.fn(),
        deletePack: vi.fn(),
        bulkDeleteStickers: vi.fn(),
        installPack: vi.fn(),
        uninstallPack: vi.fn(),
        reportPack: vi.fn(),
    },
}));

vi.mock('@common/Notify', () => ({
    notifySuccess: vi.fn(),
    notifyError: vi.fn(),
}));

const samplePack: StickerPackItem = {
    id: 10,
    title: 'Retro Cats',
    description: 'Колекція класичних котів для важливих переговорів',
    short_name: 'retro_cats',
    cover_url: '/cover.png',
    is_published: true,
    author: 'elifdef',
    stickers_count: 2,
    is_owner: true,
    is_installed: true,
    stickers: [
        { id: 1, shortcode: 'cat_ok', url: '/cat1.png', keywords: 'ok' },
        { id: 2, shortcode: 'cat_sad', url: '/cat2.png', keywords: 'sad' },
    ],
};

function renderWithProviders(ui: ReactElement) {
    const queryClient = new QueryClient({
        defaultOptions: { queries: { retry: false } },
    });

    return render(
        <QueryClientProvider client={queryClient}>
            <MemoryRouter>{ui}</MemoryRouter>
        </QueryClientProvider>
    );
}

describe('StickersModule', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        localStorage.clear();
    });

    it('renders PackCard with title, author, description and sample stickers', () => {
        const handleClick = vi.fn();
        renderWithProviders(<PackCard pack={samplePack} onClick={handleClick} />);

        expect(screen.getByText('Retro Cats')).toBeInTheDocument();
        expect(screen.getByText('@elifdef')).toBeInTheDocument();
        expect(
            screen.getByText('Колекція класичних котів для важливих переговорів')
        ).toBeInTheDocument();

        fireEvent.click(screen.getByRole('button'));
        expect(handleClick).toHaveBeenCalledWith(samplePack);
    });

    it('submits description when creating a new sticker pack', async () => {
        vi.mocked(StickerService.createPack).mockResolvedValue({
            status: 200,
            ok: true,
            code: 'PACK_CREATED',
            pack: samplePack,
        });

        renderWithProviders(
            <CreateStickerPackModal isOpen={true} onClose={vi.fn()} onRefresh={vi.fn()} />
        );

        fireEvent.change(
            screen.getByPlaceholderText('stickers.pack_title_placeholder'),
            { target: { value: 'New Pack' } }
        );
        fireEvent.change(
            screen.getByPlaceholderText('stickers.pack_description_placeholder'),
            { target: { value: 'Опис нового паку' } }
        );

        fireEvent.click(screen.getByText('action.save'));

        await waitFor(() => {
            expect(StickerService.createPack).toHaveBeenCalledWith({
                title: 'New Pack',
                description: 'Опис нового паку',
                is_published: false,
                cover: null,
            });
        });
    });

    it('stages inline bulk-renamed stickers with %inc and sends them in updatePack on save', async () => {
        vi.mocked(StickerService.updatePack).mockResolvedValue({
            status: 200,
            ok: true,
            code: 'PACK_UPDATED',
            pack: samplePack,
        });

        renderWithProviders(
            <CreateStickerPackModal
                isOpen={true}
                existingPack={samplePack}
                onClose={vi.fn()}
                onRefresh={vi.fn()}
            />
        );

        fireEvent.click(screen.getByText('stickers.bulk_rename_btn'));

        const patternInput = screen.getByPlaceholderText('furina_%inc');
        fireEvent.change(patternInput, { target: { value: '%inc_cat_%inc' } });

        expect(screen.getByText(':1_cat_1:')).toBeInTheDocument();
        expect(screen.getByText(':2_cat_2:')).toBeInTheDocument();

        fireEvent.click(screen.getByText('stickers.apply_rename'));
        expect(screen.getByText(':1_cat_1:')).toBeInTheDocument();

        fireEvent.click(screen.getByText('action.save'));

        await waitFor(() => {
            expect(StickerService.updatePack).toHaveBeenCalledWith('retro_cats', {
                title: 'Retro Cats',
                description: 'Колекція класичних котів для важливих переговорів',
                is_published: true,
                cover: null,
                cover_sticker_id: null,
                stickers: [
                    { id: 1, shortcode: '1_cat_1' },
                    { id: 2, shortcode: '2_cat_2' },
                ],
            });
        });
    });

    it('selects stickers inline in grid and bulk deletes them via StickerService.bulkDeleteStickers', async () => {
        vi.mocked(StickerService.bulkDeleteStickers).mockResolvedValue({
            status: 200,
            ok: true,
            code: 'STICKERS_DELETED',
            deleted_count: 1,
        });

        renderWithProviders(
            <CreateStickerPackModal
                isOpen={true}
                existingPack={samplePack}
                onClose={vi.fn()}
                onRefresh={vi.fn()}
            />
        );

        fireEvent.click(screen.getByText('action.select'));
        fireEvent.click(screen.getByTitle(':cat_ok:'));
        fireEvent.click(screen.getByText('stickers.bulk_delete_submit'));

        await waitFor(() => {
            expect(StickerService.bulkDeleteStickers).toHaveBeenCalledWith('retro_cats', [1]);
        });

        expect(screen.queryByTitle(':cat_ok:')).not.toBeInTheDocument();
        expect(screen.getByTitle(':cat_sad:')).toBeInTheDocument();
    });

    it('shows Telegram hold preview on long press and closes on release', () => {
        vi.useFakeTimers();

        renderWithProviders(
            <StickerPackModal isOpen={true} pack={samplePack} onClose={vi.fn()} />
        );

        const stickerBtn = screen.getByTitle(':cat_ok:');
        fireEvent.pointerDown(stickerBtn, { button: 0, clientX: 50, clientY: 50 });

        act(() => {
            vi.advanceTimersByTime(260);
        });

        expect(screen.getByText('stickers.hold_preview_hint')).toBeInTheDocument();

        fireEvent.pointerUp(window);

        expect(screen.queryByText('stickers.hold_preview_hint')).not.toBeInTheDocument();
        vi.useRealTimers();
    });

    it('displays description and installs pack in StickerPackModal', async () => {
        const foreignPack: StickerPackItem = {
            ...samplePack,
            is_owner: false,
            is_installed: false,
        };
        vi.mocked(StickerService.installPack).mockResolvedValue({
            status: 200,
            ok: true,
            code: 'PACK_INSTALLED',
        });

        renderWithProviders(
            <StickerPackModal isOpen={true} pack={foreignPack} onClose={vi.fn()} />
        );

        expect(
            screen.getByText('Колекція класичних котів для важливих переговорів')
        ).toBeInTheDocument();

        fireEvent.click(screen.getByText('action.install'));

        await waitFor(() => {
            expect(StickerService.installPack).toHaveBeenCalledWith('retro_cats');
        });
    });
});