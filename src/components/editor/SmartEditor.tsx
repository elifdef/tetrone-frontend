import { useState, useRef, useEffect, useMemo, useLayoutEffect, useCallback, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { useEditor, EditorContent } from '@tiptap/react';
import type { Editor } from '@tiptap/core';
import useEditorExtensions from './hooks/useEditorExtensions';
import { decodeTipTapContent } from '../../utils/tiptapContent';
import { hasEditorFeature } from './presets';
import FloatingFormatMenu from './FloatingFormatMenu';
import StickerPicker, { type PickerStickerItem, type PickerStickerPack } from './StickerPicker';
import { buildCanvasFontSizeStyle } from './canvasFontSize';
import { EmojiIcon, FormatTextIcon } from '@ui/Icons';
import type { EditorPresetName, TipTapDoc } from '@/types/tiptap';

export interface SmartEditorProps {
  value?: TipTapDoc | Record<string, unknown> | string | null;
  onChange?: (doc: TipTapDoc) => void;
  placeholder?: string;
  className?: string;
  onEnter?: (() => void) | null;
  onPasteFiles?: ((files: File[]) => void) | null;
  preset?: EditorPresetName | string;
  stickerPacks?: PickerStickerPack[];
  favoriteStickers?: PickerStickerItem[];
  isStickersLoading?: boolean;
  /** Render a rich text editor directly over a Fabric text box. */
  canvasMode?: boolean;
  /** Font size in Fabric scene pixels. Do not CSS-zoom the content box. */
  canvasFontSize?: number;
  /** Inverse canvas display scale, used only to keep small controls screen-sized. */
  canvasUiScale?: number;
  canvasTextStroke?: string;
  canvasTextColor?: string;
  canvasFontFamily?: string;
  onEditorReady?: (editor: Editor | null) => void;
  onBlur?: () => void;
}

interface PickerPosition {
  left: number;
  top: number;
}

const PICKER_WIDTH = 296;
const PICKER_HEIGHT = 380;
const PICKER_GUTTER = 12;

export default function SmartEditor({
  value,
  onChange,
  placeholder = '',
  className = '',
  onEnter = null,
  onPasteFiles = null,
  preset = 'post',
  stickerPacks = [],
  favoriteStickers = [],
  isStickersLoading = false,
  canvasMode = false,
  canvasFontSize = 32,
  canvasUiScale = 1,
  canvasTextStroke = '1px #000000',
  canvasTextColor = '#ffffff',
  canvasFontFamily = 'Impact, Haettenschweiler, "Arial Narrow Bold", sans-serif',
  onEditorReady,
  onBlur,
}: SmartEditorProps) {
  const { t } = useTranslation();
  const initialContent = useMemo(() => decodeTipTapContent(value), [value]);
  const [showFormatMenu, setShowFormatMenu] = useState(false);
  const [showPicker, setShowPicker] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [pickerPosition, setPickerPosition] = useState<PickerPosition | null>(null);
  const [isEmpty, setIsEmpty] = useState<boolean>(() => {
    if (!initialContent || typeof initialContent !== 'object') return true;
    const content = (initialContent as { content?: unknown }).content;
    return !Array.isArray(content) || content.length === 0;
  });

  const pickerButtonRef = useRef<HTMLButtonElement | null>(null);
  const pickerRef = useRef<HTMLDivElement | null>(null);
  const onEnterRef = useRef(onEnter);
  const onChangeRef = useRef(onChange);
  const onPasteFilesRef = useRef(onPasteFiles);
  const onEditorReadyRef = useRef(onEditorReady);
  const onBlurRef = useRef(onBlur);

  useEffect(() => { onEnterRef.current = onEnter; }, [onEnter]);
  useEffect(() => { onChangeRef.current = onChange; }, [onChange]);
  useEffect(() => { onPasteFilesRef.current = onPasteFiles; }, [onPasteFiles]);
  useEffect(() => { onEditorReadyRef.current = onEditorReady; }, [onEditorReady]);
  useEffect(() => { onBlurRef.current = onBlur; }, [onBlur]);

  const extensions = useEditorExtensions({ preset, placeholder, onEnterRef });
  const editor = useEditor({
    extensions,
    content: (initialContent as Record<string, unknown> | undefined) || undefined,
    editorProps: {
      attributes: {
        class: canvasMode
          ? 'media-editor-canvas-prosemirror outline-none whitespace-pre-wrap'
          : 'outline-none break-words whitespace-pre-wrap',
        ...(canvasMode ? { spellcheck: 'true' } : {}),
      },
      handlePaste: (_view, event) => {
        const files = event.clipboardData?.files;
        if (files && files.length > 0 && onPasteFilesRef.current) {
          onPasteFilesRef.current(Array.from(files));
          return true;
        }
        return false;
      },
    },
    onCreate: ({ editor: instance }) => setIsEmpty(instance.isEmpty),
    onUpdate: ({ editor: instance }) => {
      onChangeRef.current?.(instance.getJSON() as TipTapDoc);
      setIsEmpty(instance.isEmpty);
    },
    onBlur: () => onBlurRef.current?.(),
  }, [preset, canvasMode]);

  useEffect(() => {
    onEditorReadyRef.current?.(editor ?? null);
    return () => onEditorReadyRef.current?.(null);
  }, [editor]);

  useEffect(() => {
    if (!canvasMode || !editor || editor.isDestroyed || editor.isFocused) return undefined;
    const frame = window.requestAnimationFrame(() => editor.commands.focus());
    return () => window.cancelAnimationFrame(frame);
  }, [editor, canvasMode]);

  useEffect(() => {
    if (!editor || editor.isDestroyed) return undefined;
    const syncEmptyState = () => setIsEmpty(editor.isEmpty);
    editor.on('transaction', syncEmptyState);
    return () => editor.off('transaction', syncEmptyState);
  }, [editor]);

  useEffect(() => {
    if (!editor || editor.isDestroyed) return;
    if (!value || (typeof value === 'object' && Object.keys(value).length === 0)) {
      if (!editor.isEmpty) editor.commands.clearContent(false);
      return;
    }
    const decoded = decodeTipTapContent(value);
    if (JSON.stringify(editor.getJSON()) !== JSON.stringify(decoded)) {
      editor.commands.setContent(decoded as Record<string, unknown>, { emitUpdate: false });
    }
  }, [value, editor]);

  const canUseStickers = hasEditorFeature(preset, 'sticker');
  const updatePickerPosition = useCallback(() => {
    const anchor = pickerButtonRef.current;
    if (!anchor) return;
    const rect = anchor.getBoundingClientRect();
    const width = Math.min(PICKER_WIDTH, window.innerWidth - PICKER_GUTTER * 2);
    const height = Math.min(PICKER_HEIGHT, window.innerHeight - PICKER_GUTTER * 2);
    const maxLeft = Math.max(PICKER_GUTTER, window.innerWidth - width - PICKER_GUTTER);
    const centeredLeft = rect.left + rect.width / 2 - width / 2;
    const left = Math.min(maxLeft, Math.max(PICKER_GUTTER, centeredLeft));
    let top = rect.top - height - 8;
    if (top < PICKER_GUTTER) top = Math.min(window.innerHeight - height - PICKER_GUTTER, rect.bottom + 8);
    setPickerPosition({ left, top: Math.max(PICKER_GUTTER, top) });
  }, []);

  useLayoutEffect(() => {
    if (!showPicker) return undefined;
    updatePickerPosition();
    const handleViewportChange = () => updatePickerPosition();
    window.addEventListener('resize', handleViewportChange);
    window.addEventListener('scroll', handleViewportChange, true);
    return () => {
      window.removeEventListener('resize', handleViewportChange);
      window.removeEventListener('scroll', handleViewportChange, true);
    };
  }, [showPicker, updatePickerPosition]);

  useEffect(() => {
    if (!showPicker) return undefined;
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (!target) return;
      if (pickerRef.current?.contains(target) || pickerButtonRef.current?.contains(target)) return;
      setShowPicker(false);
    };
    document.addEventListener('pointerdown', handlePointerDown, true);
    return () => document.removeEventListener('pointerdown', handlePointerDown, true);
  }, [showPicker]);

  if (!editor) return null;

  const inverseUiScale = Math.max(0.25, Math.min(4, Number(canvasUiScale) || 1));
  const canvasContentStyle = canvasMode
    ? {
        width: '100%',
        minWidth: 0,
        minHeight: '100%',
        fontSize: `${Math.max(12, canvasFontSize)}px`,
      }
    : undefined;
  const toolbarStyle = canvasMode
    ? { transform: `scale(${inverseUiScale})`, transformOrigin: 'bottom right' as const }
    : undefined;
  const canvasRootStyle = canvasMode
    ? {
        ...buildCanvasFontSizeStyle(canvasFontSize),
        fontFamily: canvasFontFamily,
        color: canvasTextColor,
        WebkitTextStroke: canvasTextStroke,
        paintOrder: 'stroke fill',
      } as CSSProperties
    : undefined;

  return (
    <div
      className={canvasMode
        ? `media-editor-canvas-smart-editor relative flex flex-col w-full h-full min-w-0 min-h-0 ${className}`
        : `relative flex flex-1 items-end w-full min-w-0 ${className}`
      }
      style={canvasRootStyle}
    >
      <div
        className={canvasMode
          ? 'relative flex-1 w-full h-full min-h-0 min-w-0 overflow-hidden'
          : 'flex-1 py-[10px] px-[8px] cursor-text max-h-[250px] overflow-y-auto relative min-w-0'
        }
        onClick={() => editor.chain().focus().run()}
      >
        {isEmpty && (
          <div className={canvasMode
            ? 'absolute top-[3px] left-[3px] right-[3px] text-white/60 pointer-events-none italic whitespace-nowrap overflow-hidden text-ellipsis'
            : 'absolute top-[10px] left-[8px] right-[8px] text-text-muted pointer-events-none text-[13px] italic whitespace-nowrap overflow-hidden text-ellipsis'
          } style={canvasMode ? { fontSize: `${Math.max(12, canvasFontSize)}px` } : undefined}>
            {placeholder}
          </div>
        )}
        <EditorContent
          editor={editor}
          style={canvasContentStyle}
          className={canvasMode
            ? 'media-editor-canvas-editor-content block w-full min-w-0 min-h-full outline-none whitespace-pre-wrap'
            : 'block w-full outline-none h-full text-[13px] leading-[1.5] break-words whitespace-pre-wrap [&>div.ProseMirror]:min-h-[20px] [&>div.ProseMirror]:outline-none [&>div.ProseMirror]:break-words'
          }
        />
      </div>

      <div
        className={canvasMode
          ? 'absolute right-[4px] bottom-[4px] z-[30] flex items-center gap-[4px] pointer-events-auto'
          : 'flex items-center gap-[6px] pb-[6px] pr-[6px] pl-[4px] shrink-0 self-end pointer-events-auto'
        }
        style={toolbarStyle}
      >
        <button
          type="button"
          className={`bg-bg-box/90 border border-border cursor-pointer ${canvasMode ? 'w-[32px] h-[32px]' : 'w-[24px] h-[24px]'} p-0 flex items-center justify-center transition-colors outline-none shadow-sm ${showFormatMenu ? 'text-theme-link bg-[rgba(0,102,204,0.1)]' : 'text-text-muted hover:text-theme-link hover:bg-nav-hover'}`}
          onClick={(event) => {
            event.stopPropagation();
            setShowFormatMenu((current) => !current);
          }}
          title={t('editor.format_text')}
          aria-label={t('editor.format_text')}
        >
          <FormatTextIcon width={canvasMode ? 19 : 16} height={canvasMode ? 19 : 16} />
        </button>

        {canUseStickers && (
          <button
            ref={pickerButtonRef}
            type="button"
            className={`tetrone-editor-side-btn bg-bg-box/90 border border-border cursor-pointer ${canvasMode ? 'w-[32px] h-[32px]' : 'w-[24px] h-[24px]'} p-0 flex items-center justify-center transition-colors outline-none shadow-sm ${showPicker ? 'text-theme-link bg-[rgba(0,102,204,0.1)]' : 'text-text-muted hover:text-theme-link hover:bg-nav-hover'}`}
            onClick={(event) => {
              event.stopPropagation();
              if (!showPicker) updatePickerPosition();
              setShowPicker((current) => !current);
            }}
            title={t('editor.toolbar_stickers')}
            aria-label={t('editor.toolbar_stickers')}
          >
            <EmojiIcon width={canvasMode ? 19 : 16} height={canvasMode ? 19 : 16} />
          </button>
        )}
      </div>

      {canUseStickers && showPicker && pickerPosition && typeof document !== 'undefined' && createPortal(
        <div
          ref={pickerRef}
          data-sticker-picker="true"
          className="media-editor-sticker-picker-portal"
          style={{ position: 'fixed', left: pickerPosition.left, top: pickerPosition.top, zIndex: 2147483600 }}
          onPointerDown={(event) => event.stopPropagation()}
        >
          <StickerPicker
            packs={stickerPacks}
            favorites={favoriteStickers}
            isLoading={isStickersLoading}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            onSelect={(sticker) => {
              const src = sticker.url || sticker.src || sticker.poster_url || null;
              const poster = sticker.poster_url || null;
              const isAnimated = typeof src === 'string' && /\.webm($|\?)/i.test(src);

              editor.chain().focus().insertContent([{
                type: 'customSticker',
                attrs: {
                  id: sticker.id,
                  shortcode: sticker.shortcode,
                  src,
                  ...(poster ? { poster } : {}),
                  packName: sticker.pack_short_name || sticker.packName || null,
                  ...(isAnimated ? { isAnimated: true } : {}),
                },
              }]).run();
              setShowPicker(false);
            }}
          />
        </div>,
        document.body,
      )}

      {showFormatMenu && typeof document !== 'undefined' && createPortal(
        <FloatingFormatMenu
          isOpen={showFormatMenu}
          editor={editor}
          preset={preset}
          onClose={() => setShowFormatMenu(false)}
        />,
        document.body,
      )}
    </div>
  );
}
