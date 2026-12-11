// Tailwind v4 handles vendor prefixing itself (via Lightning CSS), so
// autoprefixer is no longer needed.
export default {
  plugins: {
    '@tailwindcss/postcss': {},
  },
}
