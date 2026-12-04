"use client";

import { Node, mergeAttributes } from "@tiptap/core";
import {
  NodeViewWrapper,
  ReactNodeViewRenderer,
  type NodeViewProps,
} from "@tiptap/react";
import type { MediaItem } from "@/lib/types";
import { TapedPhoto } from "@/components/TapedPhoto";

export interface PhotoBlockStorage {
  getMediaForBlock: (
    blockId: string
  ) => { media?: MediaItem; previewUrl?: string; uploading?: boolean } | undefined;
  onOpenLightbox: (blockId: string) => void;
  onCommitCaption: (blockId: string, caption: string) => void;
}

function PhotoBlockView({ node, editor, updateAttributes }: NodeViewProps) {
  const blockId = (node.attrs.blockId as string | null) ?? "";
  const caption = (node.attrs.caption as string | null) ?? "";
  const alt = (node.attrs.alt as string | null) ?? "";
  const storage = (editor.storage as { photoBlock?: PhotoBlockStorage })
    .photoBlock;

  const entry = blockId ? storage?.getMediaForBlock(blockId) : undefined;
  const media: Partial<MediaItem> & { id: string } = entry?.media ?? {
    id: (node.attrs.mediaId as string | null) ?? blockId ?? "pending",
    caption,
    alt,
  };

  return (
    <NodeViewWrapper
      as="div"
      data-block-id={blockId || undefined}
      className="my-6"
    >
      <TapedPhoto
        media={media}
        previewUrl={entry?.previewUrl}
        uploading={entry?.uploading}
        editableCaption
        captionValue={caption}
        onCaptionCommit={(nextCaption) => {
          updateAttributes({ caption: nextCaption });
          if (blockId) {
            storage?.onCommitCaption(blockId, nextCaption);
          }
        }}
        onClick={() => {
          if (blockId && entry?.media?.signedUrl) {
            storage?.onOpenLightbox(blockId);
          }
        }}
        className="max-w-md"
      />
    </NodeViewWrapper>
  );
}

export const PhotoBlockExtension = Node.create({
  name: "photoBlock",
  group: "block",
  atom: true,
  draggable: true,

  addAttributes() {
    return {
      blockId: { default: null },
      mediaId: { default: null },
      caption: { default: "" },
      alt: { default: "" },
      width: { default: null },
      height: { default: null },
      takenAt: { default: null },
    };
  },

  addStorage(): PhotoBlockStorage {
    return {
      getMediaForBlock: () => undefined,
      onOpenLightbox: () => {},
      onCommitCaption: () => {},
    };
  },

  parseHTML() {
    return [{ tag: "div[data-photo-block]" }];
  },

  renderHTML({ HTMLAttributes }) {
    return ["div", mergeAttributes(HTMLAttributes, { "data-photo-block": "true" })];
  },

  addNodeView() {
    return ReactNodeViewRenderer(PhotoBlockView);
  },
});
