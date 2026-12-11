export interface PostContentMark {
  type: string;
  attrs?: Record<string, unknown>;
}

export interface PostContentNode {
  type?: string;
  attrs?: Record<string, unknown>;
  content?: PostContentNode[];
  marks?: PostContentMark[];
  text?: string;
}

export interface Post {
  id: string;
  title: string;
  content: PostContentNode;
  excerpt?: string;
  coverImageUrl?: string | null;
  status: 'draft' | 'published';
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
}
