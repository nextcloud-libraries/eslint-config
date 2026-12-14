/*!
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { existsSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { findLibPackageJson } from './lib-version-parser.ts'

/**
 * Cached map of paths: <path_to_package.json, validator>
 */
const cachedMap = new Map<string, (name: string) => boolean>()

/**
 * Create a callback that checks whether the installed `@nextcloud/vue` library
 * provides a component as `@nextcloud/vue/components/<name>`.
 *
 * The check follows the `./components/*` entry of the package exports,
 * so it works for every library layout (e.g. `dist/Components/NcButton.mjs` in v8 and `dist/components/NcButton/index.mjs` in v9).
 *
 * @param options Options
 * @param options.cwd The current working directory
 * @param options.physicalFilename The real filename where ESLint is linting currently
 * @return Function validator, return a boolean whether the component subpath exists
 */
export function createLibComponentValidator({ cwd, physicalFilename }: { cwd: string, physicalFilename: string }): (name: string) => boolean {
	const packageJsonPath = findLibPackageJson({ cwd, physicalFilename })
	if (!packageJsonPath) {
		return () => false
	}

	if (!cachedMap.has(packageJsonPath)) {
		const { exports } = JSON.parse(readFileSync(packageJsonPath, 'utf-8'))
		const target = exports?.['./components/*']
		const pattern = typeof target === 'string'
			? target
			: (target?.import ?? target?.default)
		const packageRoot = dirname(packageJsonPath)
		const results = new Map<string, boolean>()

		cachedMap.set(packageJsonPath, (name: string) => {
			if (typeof pattern !== 'string' || !/^\w+$/.test(name)) {
				return false
			}
			if (!results.has(name)) {
				results.set(name, existsSync(resolve(packageRoot, pattern.replaceAll('*', name))))
			}
			return results.get(name)!
		})
	}

	return cachedMap.get(packageJsonPath)!
}

/**
 * Clear the module cache
 */
export function clearCache() {
	cachedMap.clear()
}
