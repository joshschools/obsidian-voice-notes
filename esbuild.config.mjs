import esbuild from 'esbuild';
import builtins from 'builtin-modules';

const dev = process.argv.includes('--dev');

const ctx = await esbuild.context({
  entryPoints: ['src/main.ts'],
  bundle: true,
  external: [
    'obsidian',
    'electron',
    '@codemirror/*',
    '@lezer/*',
    '@cm6-community/*',
    ...builtins,
  ],
  format: 'cjs',
  target: 'es2018',
  logLevel: 'info',
  sourcemap: dev ? 'inline' : false,
  outfile: 'main.js',
});

if (dev) {
  await ctx.watch();
} else {
  await ctx.rebuild();
  process.exit(0);
}
