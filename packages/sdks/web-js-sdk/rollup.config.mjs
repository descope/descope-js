import commonjs from '@rollup/plugin-commonjs';
import resolve from '@rollup/plugin-node-resolve';
import typescript from '@rollup/plugin-typescript';
import fs from 'fs';
import del from 'rollup-plugin-delete';
import dts from 'rollup-plugin-dts';
import terser from '@rollup/plugin-terser';
import replace from '@rollup/plugin-replace';

import packageJson from './package.json' with { type: 'json' };

const plugins = [
  replace({
    values: {
      BUILD_VERSION: JSON.stringify(packageJson.version),
    },
    preventAssignment: true,
  }),
  typescript({
    tsconfig: './tsconfig.json',
  }),
  commonjs(),
  resolve(),
  terser(),
];
const input = './src/index.ts';
const external = (id) =>
  !id.startsWith('\0') && !id.startsWith('.') && !id.startsWith('/');

export default [
  {
    input,
    output: {
      file: packageJson.main,
      format: 'cjs',
      sourcemap: true,
      exports: 'named',
      interop: 'compat',
    },
    plugins,
    external,
  },
  {
    input,
    output: {
      file: packageJson.module,
      format: 'esm',
      sourcemap: true,
    },
    plugins,
    external,
  },
  {
    input: './src/index.umd.ts',
    output: {
      file: 'dist/index.umd.js',
      format: 'umd',
      sourcemap: true,
      name: 'Descope',
      inlineDynamicImports: true,
    },
    plugins,
  },
  {
    input: './dist/dts/src/index.d.ts',
    output: [{ file: packageJson.types, format: 'esm' }],
    // oidc-client-ts is a dev dependency (loaded lazily), so apps don't have it:
    // bundle its types in, keep every other package external
    external: (id) => external(id) && !id.startsWith('oidc-client-ts'),
    plugins: [
      dts({ respectExternal: true }),
      del({ hook: 'buildEnd', targets: ['./dist/dts', './dist/cjs/dts'] }),
      cjsPackage(),
    ],
  },
];

function cjsPackage() {
  return {
    name: 'cjsPackage',
    buildEnd: () => {
      fs.writeFileSync(
        './dist/cjs/package.json',
        JSON.stringify({ type: 'commonjs' }),
      );
    },
  };
}
