import mdx from "@mdx-js/rollup"
import { reactRouter } from "@react-router/dev/vite"
import { transformerNotationDiff, transformerNotationFocus, transformerNotationHighlight } from "@shikijs/transformers"
import tailwindcss from "@tailwindcss/vite"
import path from "node:path"
import rehypeAutolinkHeadings from "rehype-autolink-headings"
// oxlint-disable-next-line import/no-named-as-default -- the default export is the documented entry point
import rehypePrettyCode from "rehype-pretty-code"
import rehypeSlug from "rehype-slug"
import remarkGfm from "remark-gfm"
import { defineConfig } from "vite"
import remarkTocExport from "./app/lib/remark-toc-export.ts"
import { workshopIsolation } from "./workshop-isolation.ts"

export default defineConfig({
  server: { watch: { ignored: ["**/build/**"] } },
  worker: { format: "es" },
  optimizeDeps: {
    entries: [
      "app/components/filesystem-playground.tsx",
      "app/lib/playground/workspace.worker.ts",
      "app/examples/image-tile-workshop/Workshop.tsx",
      "app/examples/image-tile-workshop/workers/*.worker.ts"
    ]
  },
  plugins: [
    workshopIsolation,
    mdx({
      providerImportSource: "@mdx-js/react",
      remarkPlugins: [remarkGfm, remarkTocExport],
      rehypePlugins: [
        rehypeSlug,
        [rehypeAutolinkHeadings, {
          behavior: "append",
          properties: { className: ["subheading-anchor"], ariaLabel: "Link to section" }
        }],
        [rehypePrettyCode, {
          theme: { dark: "github-dark", light: "github-light" },
          defaultColor: false,
          keepBackground: false,
          transformers: [transformerNotationDiff(), transformerNotationHighlight(), transformerNotationFocus()]
        }]
      ]
    }),
    tailwindcss(),
    reactRouter()
  ],
  resolve: { alias: { "~": path.resolve(import.meta.dirname, "app") } }
})
