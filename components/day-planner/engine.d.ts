export function startPlanner(
  root: HTMLElement,
  opts: {
    initial: unknown;
    external?: unknown[];
    icsUrl?: string;
    onDone?: (ext: string) => void | Promise<void>;
    save: (data: unknown) => void | Promise<void>;
  }
): (() => void) & { replace: (data: unknown) => boolean };
