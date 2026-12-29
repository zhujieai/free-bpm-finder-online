// The frozen copy's inline markdown — links ([text](href)) — rendered as
// anchors where the kit's own inline() is not reachable (page heads, notes).
import type { ReactNode } from "react";

export function mdInline(text: string): ReactNode {
  const parts = text.split(/(\[[^\]]+\]\([^)]+\))/g);
  return parts.map((part, index) => {
    const match = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (match) return <a key={index} href={match[2]}>{match[1]}</a>;
    return <span key={index}>{part}</span>;
  });
}

export function mdParagraphs(text: string): ReactNode[] {
  return text
    .split(/\n{2,}/)
    .filter((paragraph) => paragraph.trim())
    .map((paragraph, index) => <p key={index}>{mdInline(paragraph)}</p>);
}
