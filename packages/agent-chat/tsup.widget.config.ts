import { defineConfig } from 'tsup';

export default defineConfig({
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
  outExtension({ format }) {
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
});
