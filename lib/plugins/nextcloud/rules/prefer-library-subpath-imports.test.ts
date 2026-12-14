/*!
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import tsParser from '@typescript-eslint/parser'
import { RuleTester } from 'eslint'
import { beforeEach, describe, test, vi } from 'vitest'
import vueParser from 'vue-eslint-parser'
import rule from './prefer-library-subpath-imports.ts'

const createLibVersionValidator = vi.hoisted(() => vi.fn())
const createLibComponentValidator = vi.hoisted(() => vi.fn())

vi.mock('../utils/lib-version-parser.ts', () => ({
	createLibVersionValidator,
}))
vi.mock('../utils/lib-component-resolver.ts', () => ({
	createLibComponentValidator,
}))

const COMPONENTS = ['NcButton', 'NcNoteCard', 'NcSelect']

describe('prefer-library-subpath-imports', () => {
	const ruleTester = new RuleTester({
		languageOptions: {
			parser: vueParser,
			parserOptions: {
				parser: tsParser,
			},
		},
	})

	beforeEach(() => {
		createLibVersionValidator.mockReturnValue(() => true)
		createLibComponentValidator.mockReturnValue((name: string) => COMPONENTS.includes(name))
	})

	test('ignored if the library is not installed or too old', () => {
		createLibVersionValidator.mockReturnValue(() => false)
		ruleTester.run('prefer-library-subpath-imports', rule, {
			valid: [
				{
					code: 'import { NcButton } from \'@nextcloud/vue\'',
					filename: '/a/src/main.ts',
				},
			],
			invalid: [],
		})
	})

	test('prefer-library-subpath-imports', () => {
		ruleTester.run('prefer-library-subpath-imports', rule, {
			valid: [
				{
					code: 'import NcButton from \'@nextcloud/vue/components/NcButton\'',
					filename: '/a/src/main.ts',
				},
				{
					code: 'import { spawnDialog } from \'@nextcloud/vue/functions/dialog\'',
					filename: '/a/src/main.ts',
				},
				{
					code: 'import { something } from \'@nextcloud/vue-select\'',
					filename: '/a/src/main.ts',
				},
				{
					code: 'import type { NcSelectOption } from \'@nextcloud/vue\'',
					filename: '/a/src/main.ts',
				},
				{
					code: 'import { type NcSelectOption } from \'@nextcloud/vue\'',
					filename: '/a/src/main.ts',
				},
				{
					code: 'export type { NcSelectOption } from \'@nextcloud/vue\'',
					filename: '/a/src/main.ts',
				},
				{
					code: 'const lib = import(\'@nextcloud/vue/components/NcButton\')',
					filename: '/a/src/main.ts',
				},
			],
			invalid: [
				{
					code: 'import { NcButton } from \'@nextcloud/vue\'',
					filename: '/a/src/main.ts',
					errors: [{ messageId: 'preferSubpath' }],
					output: 'import NcButton from \'@nextcloud/vue/components/NcButton\'',
				},
				{
					code: 'import { NcButton, NcNoteCard as Note } from "@nextcloud/vue";',
					filename: '/a/src/main.ts',
					errors: [{ messageId: 'preferSubpath' }],
					output: 'import NcButton from \'@nextcloud/vue/components/NcButton\';\nimport Note from \'@nextcloud/vue/components/NcNoteCard\';',
				},
				{
					code: '<script setup lang="ts">\nimport { NcButton, NcSelect } from \'@nextcloud/vue\'\n</script>',
					filename: '/a/src/App.vue',
					errors: [{ messageId: 'preferSubpath' }],
					output: '<script setup lang="ts">\nimport NcButton from \'@nextcloud/vue/components/NcButton\'\nimport NcSelect from \'@nextcloud/vue/components/NcSelect\'\n</script>',
				},
				// not fixable: not only components
				{
					code: 'import { NcButton, spawnDialog } from \'@nextcloud/vue\'',
					filename: '/a/src/main.ts',
					errors: [{ messageId: 'preferSubpath' }],
					output: null,
				},
				// not fixable: not a component of the installed library
				{
					code: 'import { NcMentionBubble } from \'@nextcloud/vue\'',
					filename: '/a/src/main.ts',
					errors: [{ messageId: 'preferSubpath' }],
					output: null,
				},
				// not fixable: mixed type and value imports
				{
					code: 'import { type NcSelectOption, NcSelect } from \'@nextcloud/vue\'',
					filename: '/a/src/main.ts',
					errors: [{ messageId: 'preferSubpath' }],
					output: null,
				},
				{
					code: 'import * as NcVue from \'@nextcloud/vue\'',
					filename: '/a/src/main.ts',
					errors: [{ messageId: 'preferSubpath' }],
					output: null,
				},
				{
					code: 'import \'@nextcloud/vue\'',
					filename: '/a/src/main.ts',
					errors: [{ messageId: 'preferSubpath' }],
					output: null,
				},
				{
					code: 'const lib = await import(\'@nextcloud/vue\')',
					filename: '/a/src/main.ts',
					errors: [{ messageId: 'preferSubpath' }],
				},
				{
					code: 'export { NcButton } from \'@nextcloud/vue\'',
					filename: '/a/src/main.ts',
					errors: [{ messageId: 'preferSubpath' }],
				},
				{
					code: 'export * from \'@nextcloud/vue\'',
					filename: '/a/src/main.ts',
					errors: [{ messageId: 'preferSubpath' }],
				},
			],
		})
	})
})
