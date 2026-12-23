import typescript from '@rollup/plugin-typescript';
import autoExternal from 'rollup-plugin-auto-external';
import define from 'rollup-plugin-define';
import preserveDirectives from 'rollup-plugin-preserve-directives';
import { nodeResolve } from '@rollup/plugin-node-resolve';
import alias from '@rollup/plugin-alias';
import noEmit from 'rollup-plugin-no-emit';

import packageJson from './package.json' with { type: 'json' };

const nextSubPackages = [
	'next/server',
	'next/dynamic',
	'next/navigation',
	'next/router',
	'next/link',
	'next/headers'
];

// Common plugins for all configurations
const commonPlugins = (outputDir) => [
	define({
		replacements: {
			BUILD_VERSION: JSON.stringify(packageJson.version)
		}
	}),
	typescript({
		tsconfig: './tsconfig.json',
		declaration: false
	}),
	// swcPreserveDirectives(),
	preserveDirectives({ supressPreserveModulesWarning: true }),
	nodeResolve(),
	// commonjs(),
	alias({
		entries: nextSubPackages.map((alias) => {
			// Append the `.js` suffix to Next.js sub-packages
			// to ensure compatibility with Node environments
			return { find: alias, replacement: `${alias}.js` };
		})
	}),
	autoExternal()
	// terser()
];
// One build for the main, server and client entries. preserveModulesRoot keeps
// each file at its src path (dist/esm/server/index.js), even when an entry
// imports from a sibling folder such as src/shared.
const baseConf = {
	input: {
		index: 'src/index.ts',
		'server/index': 'src/server/index.ts',
		'client/index': 'src/client/index.ts'
	},
	external: [
		'react',
		'react/jsx-runtime',
		'@descope/react-sdk',
		'@descope/web-component',
		...nextSubPackages.map((alias) => `${alias}.js`)
	],
	onwarn(warning, warn) {
		if (
			warning.code === 'MODULE_LEVEL_DIRECTIVE' &&
			/use client/.test(warning.message)
		) {
			return; // silence Next.js client directive noise
		}
		warn(warning);
	}
};

const configurations = [
	{
		...baseConf,
		output: {
			dir: 'dist/cjs',
			sourcemap: true,
			format: 'cjs',
			preserveModules: true,
			preserveModulesRoot: 'src',
			exports: 'auto'
		},
		plugins: commonPlugins('dist/cjs')
	},
	{
		...baseConf,
		output: {
			dir: 'dist/esm',
			sourcemap: true,
			format: 'esm',
			preserveModules: true,
			preserveModulesRoot: 'src'
		},
		plugins: commonPlugins('dist/esm')
	}
];

export default [
	...configurations,
	{
		input: 'src/index.ts',
		output: [{ dir: './dist', format: 'esm' }],
		external: [
			'react',
			'react/jsx-runtime',
			'@descope/react-sdk',
			'@descope/web-component',
			...nextSubPackages.map((alias) => `${alias}.js`)
		],
		onwarn(warning, warn) {
			// Silence repeated 'use client' directive noise & externalized dependency notices
			if (
				warning.code === 'MODULE_LEVEL_DIRECTIVE' &&
				/use client/.test(warning.message)
			) {
				return;
			}
			if (
				warning.code === 'UNRESOLVED_IMPORT' &&
				warning.source &&
				['react', '@descope/react-sdk', 'next/'].some((p) =>
					warning.source.startsWith(p)
				)
			) {
				return; // already treated as external intentionally
			}
			warn(warning);
		},
		plugins: [
			typescript({
				tsconfig: './tsconfig.json',
				compilerOptions: {
					rootDir: './src',
					declaration: true,
					declarationDir: './dist/types'
				}
			}),
			noEmit({ match: (file) => file.endsWith('.js') })
		]
	}
];
