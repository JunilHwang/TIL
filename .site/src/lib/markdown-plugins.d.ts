declare module 'markdown-it-container' {
  import type MarkdownIt from 'markdown-it';
  import type { RenderRule } from 'markdown-it/lib/renderer.mjs';

  export default function container(md: MarkdownIt, name: string, options: { render: RenderRule }): void;
}

declare module 'markdown-it-plantuml' {
  import type { PluginWithOptions } from 'markdown-it';

  const plantuml: PluginWithOptions<{ server?: string }>;
  export default plantuml;
}

declare module 'markdown-it-underline' {
  import type { PluginSimple } from 'markdown-it';

  const underline: PluginSimple;
  export default underline;
}

declare module 'markdown-it-task-lists' {
  import type { PluginWithOptions } from 'markdown-it';

  const taskLists: PluginWithOptions<{ enabled?: boolean; label?: boolean; labelAfter?: boolean }>;
  export default taskLists;
}
