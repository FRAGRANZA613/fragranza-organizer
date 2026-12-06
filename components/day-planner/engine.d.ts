export function startPlanner(
  root: HTMLElement,
  opts: { initial: unknown; save: (data: unknown) => void | Promise<void> }
): () => void;
