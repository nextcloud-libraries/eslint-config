/*!
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { fs, vol } from 'memfs'
import { findPackageJSON } from 'node:module'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { clearCache, createLibComponentValidator } from './lib-component-resolver.ts'

vi.mock('node:fs', () => fs)
vi.mock('node:module', async (importOriginal) => {
	// eslint-disable-next-line @typescript-eslint/consistent-type-imports
	const original = await importOriginal<typeof import('node:module')>()
	return {
		...original,
		findPackageJSON: vi.fn(),
	}
})

const PACKAGE_JSON = '/a/node_modules/@nextcloud/vue/package.json'

describe('createLibComponentValidator', () => {
	beforeEach(() => {
		clearCache()
		vi.mocked(findPackageJSON).mockReturnValue(PACKAGE_JSON)
	})
	afterEach(() => vol.reset())

	it('returns false without nextcloud/vue in dependencies', () => {
		vi.mocked(findPackageJSON).mockImplementation(() => {
			throw new Error("Cannot find package '@nextcloud/vue' imported from /a/src/b.js", { cause: 'ERR_MODULE_NOT_FOUND' })
		})
		const fn = createLibComponentValidator({ cwd: '', physicalFilename: '/a/src/b.js' })
		expect(fn('NcButton')).toBe(false)
	})

	it('resolves components with the v9 layout', () => {
		vol.fromNestedJSON({
			'/a/node_modules/@nextcloud/vue': {
				'package.json': JSON.stringify({
					version: '9.0.0',
					exports: { './components/*': { types: './dist/components/*/index.d.ts', import: './dist/components/*/index.mjs' } },
				}),
				dist: { components: { NcButton: { 'index.mjs': '' } } },
			},
		})
		const fn = createLibComponentValidator({ cwd: '', physicalFilename: '/a/src/b.js' })
		expect(fn('NcButton')).toBe(true)
		expect(fn('NcMentionBubble')).toBe(false)
	})

	it('resolves components with the v8 layout', () => {
		vol.fromNestedJSON({
			'/a/node_modules/@nextcloud/vue': {
				'package.json': JSON.stringify({
					version: '8.23.0',
					exports: { './components/*': { import: './dist/Components/*.mjs', require: './dist/Components/*.cjs' } },
				}),
				dist: { Components: { 'NcButton.mjs': '' } },
			},
		})
		const fn = createLibComponentValidator({ cwd: '/a', physicalFilename: 'src/b.js' })
		expect(fn('NcButton')).toBe(true)
		expect(fn('NcSelect')).toBe(false)
	})

	it('returns false without components subpath export', () => {
		vol.fromNestedJSON({
			'/a/node_modules/@nextcloud/vue': {
				'package.json': JSON.stringify({ version: '8.22.0', exports: { '.': './dist/index.mjs' } }),
				dist: { Components: { 'NcButton.mjs': '' } },
			},
		})
		const fn = createLibComponentValidator({ cwd: '', physicalFilename: '/a/src/b.js' })
		expect(fn('NcButton')).toBe(false)
	})

	it('rejects names that are not identifiers', () => {
		vol.fromNestedJSON({
			'/a/node_modules/@nextcloud/vue': {
				'package.json': JSON.stringify({ version: '9.0.0', exports: { './components/*': { import: './dist/components/*/index.mjs' } } }),
				dist: { components: { NcButton: { 'index.mjs': '' } } },
			},
		})
		const fn = createLibComponentValidator({ cwd: '', physicalFilename: '/a/src/b.js' })
		expect(fn('../components/NcButton')).toBe(false)
	})
})
