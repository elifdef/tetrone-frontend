import type { ReactNode } from 'react';
import { useEditorCore } from './useEditorCore';
import { useShapes } from './useShapes';
import { useRichText } from './useRichText';
import { useMemeGenerator } from './useMemeGenerator';
import { useFilters } from './useFilters';
import { useTransform } from './useTransform';
import { useCollage } from './useCollage';
import { useStickerOverlay } from './useStickerOverlay';
import type { MediaEditorProps } from '../types/editor.types';

export interface EditorModule {
  id: string;
  isActive: boolean;
  renderSidebarButton?: () => ReactNode;
  renderSettingsPanel?: () => ReactNode;
  renderOverlays?: () => ReactNode;
}

export const useMediaEditor = (props: MediaEditorProps) => {
  const core = useEditorCore(props);

  const shapesModule = useShapes(core, props.t);
  const richTextModule = useRichText(core, props.t, props.stickerPacks ?? []);
  const memeModule = useMemeGenerator(core, props.t);
  const filtersModule = useFilters(core, props.t);
  const transformModule = useTransform(core, props.t);
  const collageModule = useCollage(core, props.t);
  const stickerModule = useStickerOverlay(core, props.t, props.stickerPacks ?? []);

  const modules: EditorModule[] = [
    shapesModule,
    richTextModule,
    memeModule,
    filtersModule,
    transformModule,
    collageModule,
    stickerModule,
  ];

  const handleSave = async () => {
    if (!props.file) return;
    await core.actions.handleSave(props.file, props.onSave);
  };

  return {
    refs: core.refs,
    state: core.state,
    actions: { ...core.actions, handleSave },
    modules,
  };
};
