import type { ArrayExpression, Expression } from "estree"
import type { Root } from "mdast"
import type { MdxjsEsm } from "mdast-util-mdxjs-esm"
import { toString } from "mdast-util-to-string"
import { visit } from "unist-util-visit"

export interface TOCItem {
  id: string
  value: string
  depth: number
}

/**
 * Remark plugin that extracts h2-h4 headings from MDX content
 * and injects `export const toc = [...]` into the module.
 */
const remarkTocExport = () => {
  return (tree: Root) => {
    const headings: Array<TOCItem> = []

    visit(tree, "heading", (node) => {
      if (node.depth >= 2 && node.depth <= 4) {
        const value = toString(node)

        // Generate slug matching rehype-slug (github-slugger style)
        const id = value
          .toLowerCase()
          .replace(/[^\w\s-]/g, "")
          .replace(/\s+/g, "-")
          .replace(/-+/g, "-")
          .trim()

        headings.push({ id, depth: node.depth, value })
      }
    })

    const tocArrayAst: ArrayExpression = {
      type: "ArrayExpression",
      elements: headings.map((h) => ({
        type: "ObjectExpression",
        properties: [
          {
            type: "Property",
            key: { type: "Identifier", name: "id" },
            value: { type: "Literal", value: h.id },
            kind: "init",
            computed: false,
            method: false,
            shorthand: false
          },
          {
            type: "Property",
            key: { type: "Identifier", name: "value" },
            value: { type: "Literal", value: h.value },
            kind: "init",
            computed: false,
            method: false,
            shorthand: false
          },
          {
            type: "Property",
            key: { type: "Identifier", name: "depth" },
            value: { type: "Literal", value: h.depth },
            kind: "init",
            computed: false,
            method: false,
            shorthand: false
          }
        ]
      }))
    }

    tree.children.push(exportValue("toc", tocArrayAst))
    // React Router reads the handle from the matched route module.
    tree.children.push(exportValue("handle", {
      type: "ObjectExpression",
      properties: [{
        type: "Property",
        key: { type: "Identifier", name: "toc" },
        value: tocArrayAst,
        kind: "init",
        computed: false,
        method: false,
        shorthand: false
      }]
    }))
  }
}

function exportValue(name: string, init: Expression): MdxjsEsm {
  return {
    type: "mdxjsEsm",
    value: "",
    data: {
      estree: {
        type: "Program",
        sourceType: "module",
        body: [
          {
            type: "ExportNamedDeclaration",
            attributes: [],
            specifiers: [],
            source: null,
            declaration: {
              type: "VariableDeclaration",
              kind: "const",
              declarations: [
                {
                  type: "VariableDeclarator",
                  id: { type: "Identifier", name },
                  init
                }
              ]
            }
          }
        ]
      }
    }
  }
}

export default remarkTocExport
