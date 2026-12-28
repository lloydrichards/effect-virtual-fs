import assert from "node:assert/strict"
import type { View } from "../src/workbench/domain.ts"

export const fileText = (view: View, path: string) => {
  const file = view.files.find((item) => item.path === path)
  assert.ok(file, `Expected the workspace to contain ${path}`)

  return file.text
}
