import type { Group } from "./types";

/** Add only visible copies. Prefer the user's keeper, then a copy outside the view. */
export function selectVisibleDuplicates(groups: Group[], visible: Set<number>, selected: Set<number>): Set<number> {
  const next = new Set(selected);
  for (const group of groups) {
    const retained = group.files.filter(file => !selected.has(file.id));
    const keeper = retained.find(file => !visible.has(file.id)) ?? retained[0];
    for (const file of group.files) {
      if (file.id !== keeper?.id && visible.has(file.id)) next.add(file.id);
    }
  }
  return next;
}
