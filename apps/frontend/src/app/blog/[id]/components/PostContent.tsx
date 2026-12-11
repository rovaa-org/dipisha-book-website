import { Fragment, type ReactNode } from "react";
import type { PostContentMark, PostContentNode } from "@/app/types/post";

const HEADING_TAGS = ["h1", "h2", "h3", "h4", "h5", "h6"] as const;

function stringAttr(
  attrs: Record<string, unknown> | undefined,
  name: string,
): string | undefined {
  const value = attrs?.[name];
  return typeof value === "string" ? value : undefined;
}

function renderMark(
  mark: PostContentMark,
  key: string,
  children: ReactNode,
): ReactNode {
  switch (mark.type) {
    case "bold":
      return <strong key={key}>{children}</strong>;
    case "italic":
      return <em key={key}>{children}</em>;
    case "underline":
      return <u key={key}>{children}</u>;
    case "strike":
      return <s key={key}>{children}</s>;
    case "code":
      return <code key={key}>{children}</code>;
    case "link": {
      const href = stringAttr(mark.attrs, "href");
      return href ? (
        <a key={key} href={href}>
          {children}
        </a>
      ) : (
        children
      );
    }
    default:
      return children;
  }
}

function renderChildren(
  nodes: PostContentNode[] | undefined,
  keyPrefix: string,
): ReactNode {
  if (!nodes || nodes.length === 0) return null;
  return nodes.map((node, index) =>
    renderNode(node, `${keyPrefix}-${index}`),
  );
}

function renderText(node: PostContentNode, key: string): ReactNode {
  const text = node.text ?? "";
  return (node.marks ?? []).reduce<ReactNode>(
    (children, mark, index) =>
      renderMark(mark, `${key}-mark-${index}-${mark.type}`, children),
    text,
  );
}

function renderNode(node: PostContentNode | undefined, key: string): ReactNode {
  if (!node) return null;

  if (node.type === "text") {
    return renderText(node, key);
  }

  const children = renderChildren(node.content, key);

  switch (node.type) {
    case "doc":
      return <Fragment key={key}>{children}</Fragment>;
    case "paragraph":
      return <p key={key}>{children}</p>;
    case "heading": {
      const rawLevel = node.attrs?.level;
      const level =
        typeof rawLevel === "number"
          ? Math.min(6, Math.max(1, rawLevel))
          : 1;
      const Heading = HEADING_TAGS[level - 1];
      return <Heading key={key}>{children}</Heading>;
    }
    case "hardBreak":
      return <br key={key} />;
    case "bulletList":
      return <ul key={key}>{children}</ul>;
    case "orderedList":
      return <ol key={key}>{children}</ol>;
    case "listItem":
      return <li key={key}>{children}</li>;
    case "blockquote":
      return <blockquote key={key}>{children}</blockquote>;
    case "codeBlock":
      return (
        <pre key={key}>
          <code>{children}</code>
        </pre>
      );
    case "horizontalRule":
      return <hr key={key} />;
    case "image": {
      const src = stringAttr(node.attrs, "src");
      if (!src) return null;
      return (
        <img
          key={key}
          src={src}
          alt={stringAttr(node.attrs, "alt") ?? ""}
          loading="lazy"
          decoding="async"
        />
      );
    }
    default:
      if (children) return <Fragment key={key}>{children}</Fragment>;
      if (node.text) return node.text;
      return null;
  }
}

interface PostContentProps {
  content: PostContentNode;
}

/**
 * Server-side renderer for Novel/Tiptap JSON content. Being a server
 * component keeps the post body in the exported HTML instead of only in
 * the client-side payload.
 */
export default function PostContent({ content }: PostContentProps) {
  return <>{renderNode(content, "post-content")}</>;
}
