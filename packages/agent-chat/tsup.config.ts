import { defineConfig } from 'tsup';

export default defineConfig([
  // 1. Library build for React consumers (ESM, CJS, DTS)
  {
    entry: ['src/index.ts'],
    format: ['esm', 'cjs'],
    dts: true,
    sourcemap: true,
    clean: true,
    splitting: false,
    treeshake: true,
    minify: false,
    external: ['react', 'react-dom'],
    esbuildOptions(options) {
      options.jsx = 'automatic';
    },
    injectStyle: false,
  },
  // 2. Standalone Widget bundle for Symfony / Non-React consumers (IIFE)
  {
    entry: {
      'agent-chat-widget': 'src/widget.tsx',
    },
    format: ['iife'],
    globalName: 'AgentChatWidgetBundle',
    outDir: 'dist',
    dts: false,
    sourcemap: false,
    clean: false,
    minify: true,
    noExternal: [/.*/],
    outExtension() {
      return {
        js: '.js',
      };
    },
    define: {
      'process.env.NODE_ENV': JSON.stringify('production'),
    },
    esbuildOptions(options) {
      options.jsx = 'automatic';
    },
    injectStyle: true,
  },
]);
