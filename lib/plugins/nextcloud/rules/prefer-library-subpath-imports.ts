/*!
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import type { TSESTree } from '@typescript-eslint/types'
import type { Rule } from 'eslint'
import type * as ESTree from 'estree'

import { createLibComponentValidator } from '../utils/lib-component-resolver.ts'
import { createLibVersionValidator } from '../utils/lib-version-parser.ts'

const LIBRARY = '@nextcloud/vue'

/*
 Subpath exports were introduced in @nextcloud/vue v8.23.0
 https://github.com/nextcloud-libraries/nextcloud-vue/pull/6385
 */
const rule: Rule.RuleModule = {
	meta: {
		type: 'suggestion',
		docs: {
			description: 'Import @nextcloud/vue exports from their subpaths instead of the package entry point',
			recommended: true,
		},
		fixable: 'code',
		messages: {
			preferSubpath: 'Importing from "@nextcloud/vue" bundles all components of the library. Import from the subpath instead, e.g. "@nextcloud/vue/components/NcButton" or "@nextcloud/vue/functions/dialog"',
		},
	},

	create(context) {
		if (!createLibVersionValidator(context)('8.23.0')) {
			return {}
		}

		const isComponent = createLibComponentValidator(context)

		/**
		 * @param node The node to check
		 */
		function reportSource(node: ESTree.Node & { source?: ESTree.Node | null }) {
			if (node.source?.type === 'Literal' && node.source.value === LIBRARY) {
				context.report({ node, messageId: 'preferSubpath' })
			}
		}

		return {
			ImportDeclaration(node: ESTree.ImportDeclaration | TSESTree.ImportDeclaration) {
				if (node.source.value !== LIBRARY || ('importKind' in node && node.importKind === 'type')) {
					return
				}

				const valueSpecifiers = node.specifiers.filter((specifier) => !('importKind' in specifier && specifier.importKind === 'type'))
				if (node.specifiers.length > 0 && valueSpecifiers.length === 0) {
					return
				}

				const components = valueSpecifiers
					.filter((specifier) => specifier.type === 'ImportSpecifier')
					.map((specifier) => ({
						local: specifier.local.name,
						imported: specifier.imported.type === 'Identifier' ? specifier.imported.name : String(specifier.imported.value),
					}))
					.filter(({ imported }) => isComponent(imported))

				const canFix = components.length > 0 && components.length === node.specifiers.length
				const semicolon = context.sourceCode.getText(node as ESTree.Node).trimEnd().endsWith(';') ? ';' : ''

				context.report({
					node: node as ESTree.Node,
					messageId: 'preferSubpath',
					fix: canFix
						? (fixer) => fixer.replaceText(
								node as ESTree.Node,
								components
									.map(({ local, imported }) => `import ${local} from '${LIBRARY}/components/${imported}'${semicolon}`)
									.join('\n'),
							)
						: null,
				})
			},
			ImportExpression: reportSource,
			ExportAllDeclaration(node: ESTree.ExportAllDeclaration | TSESTree.ExportAllDeclaration) {
				if (!('exportKind' in node && node.exportKind === 'type')) {
					reportSource(node as ESTree.ExportAllDeclaration)
				}
			},
			ExportNamedDeclaration(node: ESTree.ExportNamedDeclaration | TSESTree.ExportNamedDeclaration) {
				if (!('exportKind' in node && node.exportKind === 'type')) {
					reportSource(node as ESTree.ExportNamedDeclaration)
				}
			},
		}
	},
}

export default rule
