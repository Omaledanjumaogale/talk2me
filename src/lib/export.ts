import {
  AlignmentType,
  BorderStyle,
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  TextRun
} from "docx";
import type { Note } from "./types";

export function wordCount(text: string): number {
  const matches = text.trim().match(/[\p{L}\p{N}'’-]+/gu);
  return matches ? matches.length : 0;
}

export function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 64) || "talk2me-note"
  );
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function noteToMarkdown(note: Pick<Note, "title" | "text" | "createdAt" | "durationSec">): string {
  const date = new Date(note.createdAt).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short"
  });
  const minutes = Math.floor(note.durationSec / 60);
  const seconds = Math.round(note.durationSec % 60).toString().padStart(2, "0");
  const meta = [date, `${wordCount(note.text)} words`, `${minutes}:${seconds} recorded`].join(" · ");
  return `# ${note.title || "Untitled note"}\n\n_${meta}_\n\n${note.text.trim()}\n\n---\n\nMade with Talk2Me — private, on-device voice notes.\n`;
}

export function downloadMarkdown(note: Pick<Note, "title" | "text" | "createdAt" | "durationSec">): void {
  const markdown = noteToMarkdown(note);
  downloadBlob(new Blob([markdown], { type: "text/markdown;charset=utf-8" }), `${slugify(note.title)}.md`);
}

export async function downloadDocx(note: Pick<Note, "title" | "text" | "createdAt" | "durationSec">): Promise<void> {
  const date = new Date(note.createdAt).toLocaleString(undefined, {
    dateStyle: "long",
    timeStyle: "short"
  });
  const body = note.text
    .trim()
    .split(/\n{2,}/)
    .filter(Boolean)
    .map(
      (block) =>
        new Paragraph({
          children: [
            new TextRun({
              text: block.replace(/\n/g, " "),
              size: 23,
              color: "2D2933",
              font: "Aptos"
            })
          ],
          spacing: { after: 220, line: 340 }
        })
    );

  const doc = new Document({
    creator: "Talk2Me",
    title: note.title || "Untitled note",
    description: "Created with Talk2Me, private on-device speech-to-text.",
    styles: {
      default: {
        document: {
          run: { font: "Aptos", size: 23, color: "2D2933" }
        }
      }
    },
    sections: [
      {
        properties: {
          page: { margin: { top: 1000, right: 1080, bottom: 1000, left: 1080 } }
        },
        children: [
          new Paragraph({
            children: [new TextRun({ text: "TALK2ME  ·  VOICE NOTE", size: 17, color: "FF6B4A", bold: true, characterSpacing: 40 })],
            spacing: { after: 260 },
            alignment: AlignmentType.LEFT
          }),
          new Paragraph({
            text: note.title || "Untitled note",
            heading: HeadingLevel.TITLE,
            spacing: { after: 120 }
          }),
          new Paragraph({
            children: [
              new TextRun({
                text: `${date}  •  ${wordCount(note.text)} words`,
                italics: true,
                size: 19,
                color: "8A8294"
              })
            ],
            spacing: { after: 420 }
          }),
          ...body,
          new Paragraph({
            border: { top: { color: "E9E2D6", space: 16, size: 8, style: BorderStyle.SINGLE } },
            spacing: { before: 400 },
            children: [
              new TextRun({
                text: "Made with Talk2Me — private, on-device voice notes.",
                size: 17,
                color: "8A8294"
              })
            ]
          })
        ]
      }
    ]
  });

  const blob = await Packer.toBlob(doc);
  downloadBlob(blob, `${slugify(note.title)}.docx`);
}
