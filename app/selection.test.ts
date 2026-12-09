import { expect, test } from "nsh/test";
import { selectVisibleDuplicates } from "./selection";
import type { Group } from "./types";

const groups: Group[] = [
  { hash: "a", size: 10, files: [1, 2, 3].map(id => ({ id, name: `${id}.txt`, path: `${id}.txt`, size: 10, modified_ms: 0 })) },
  { hash: "b", size: 20, files: [4, 5].map(id => ({ id, name: `${id}.png`, path: `${id}.png`, size: 20, modified_ms: 0 })) },
];

test("selects only visible duplicates and leaves other groups unchanged", () => {
  expect([...selectVisibleDuplicates(groups, new Set([2]), new Set([5]))].sort()).toEqual([2, 5]);
});

test("preserves the user's keeper when selecting the current view", () => {
  expect([...selectVisibleDuplicates(groups, new Set([1, 2, 3]), new Set([1, 2]))].sort()).toEqual([1, 2]);
});

test("retains one copy and treats an empty view as a no-op", () => {
  expect([...selectVisibleDuplicates(groups, new Set([1, 2, 3, 4, 5]), new Set())].sort()).toEqual([2, 3, 5]);
  expect([...selectVisibleDuplicates(groups, new Set(), new Set([2]))]).toEqual([2]);
});
