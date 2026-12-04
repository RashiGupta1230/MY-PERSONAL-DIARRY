import type { ExportBundle } from "@/lib/types";

export interface FormattedExportFiles {
  jsonContent: string;
  markdownFiles: Array<{ path: string; content: string }>;
}

export function buildExportFiles(bundle: ExportBundle): FormattedExportFiles {
  const entityMap = new Map(bundle.entities.map((e) => [e.id, e]));
  const tagsByBlock = new Map<
    string,
    Array<{ name: string; type: string; relation: string | null; value: number | null }>
  >();

  for (const link of bundle.block_entities) {
    const ent = entityMap.get(link.entity_id);
    if (!ent) continue;
    const list = tagsByBlock.get(link.block_id) ?? [];
    list.push({
      name: ent.name,
      type: ent.type,
      relation: link.relation,
      value: link.value,
    });
    tagsByBlock.set(link.block_id, list);
  }

  const mediaByBlock = new Map<string, string[]>();
  for (const m of bundle.media) {
    if (!m.block_id) continue;
    const list = mediaByBlock.get(m.block_id) ?? [];
    list.push(m.storage_path);
    mediaByBlock.set(m.block_id, list);
  }

  const blocksByEntry = new Map<string, typeof bundle.blocks>();
  for (const b of bundle.blocks) {
    const list = blocksByEntry.get(b.entry_id) ?? [];
    list.push(b);
    blocksByEntry.set(b.entry_id, list);
  }

  const markdownFiles = bundle.entries.map((entry) => {
    const entryBlocks = (blocksByEntry.get(entry.id) ?? []).sort(
      (a, b) => a.position - b.position
    );

    const uniqueTagNames = Array.from(
      new Set(
        entryBlocks.flatMap((b) =>
          (tagsByBlock.get(b.id) ?? []).map((t) => `${t.type}:${t.name}`)
        )
      )
    );

    const frontmatter = [
      "---",
      `date: ${entry.date}`,
      `entry_id: ${entry.id}`,
      `tags: [${uniqueTagNames.map((t) => `"${t.replace(/"/g, '\\"')}"`).join(", ")}]`,
      "---",
      "",
      `# ${entry.date}`,
      "",
    ];

    const bodyLines: string[] = [];
    for (const block of entryBlocks) {
      const content = block.content ?? { type: "paragraph", text: "" };
      const text = (block.plain_text ?? content.text ?? content.caption ?? "").trim();
      const tags = tagsByBlock.get(block.id) ?? [];
      const photos = mediaByBlock.get(block.id) ?? [];

      if (content.type === "blockquote" && text) {
        bodyLines.push(`> ${text}`);
      } else if (text) {
        bodyLines.push(text);
      }

      for (const path of photos) {
        bodyLines.push(`![photo](${path})`);
      }

      const metaParts: string[] = [];
      if (tags.length > 0) {
        metaParts.push(
          tags
            .map((t) =>
              t.type === "person"
                ? `@${t.name}`
                : t.type === "trait"
                ? `#Growth:${t.name}${t.value ? `(${t.value}/5)` : ""}`
                : `#${t.name}`
            )
            .join(" ")
        );
      }
      if (block.sentiment) metaParts.push(`mood:${block.sentiment}`);
      if (block.importance !== null) {
        metaParts.push(`importance:${block.importance}/10`);
      }
      if (content.note) metaParts.push(`note:"${content.note}"`);

      if (metaParts.length > 0) {
        bodyLines.push(`_${metaParts.join(" · ")}_`);
      }
      bodyLines.push("");
    }

    return {
      path: `entries/${entry.date}.md`,
      content: [...frontmatter, ...bodyLines].join("\n").trimEnd() + "\n",
    };
  });

  return {
    jsonContent: JSON.stringify(bundle, null, 2),
    markdownFiles,
  };
}

export function parseExportBackup(jsonContent: string): ExportBundle {
  const parsed = JSON.parse(jsonContent) as ExportBundle;
  if (
    !parsed ||
    parsed.version !== 1 ||
    !Array.isArray(parsed.entries) ||
    !Array.isArray(parsed.blocks) ||
    !Array.isArray(parsed.entities)
  ) {
    throw new Error("Invalid journal backup JSON.");
  }
  return parsed;
}
