// Add an RSS or Atom blog with a stable id, its feed URL and its editorial topic.
export type AiSource =
  | { id: string; type: 'reading-list'; url: string }
  | { id: string; type: 'rss' | 'atom'; url: string; topic: string }

export const aiSources: AiSource[] = [
  { id: 'antaripa', type: 'reading-list', url: 'https://antaripasaha.com/blogs' },
]
