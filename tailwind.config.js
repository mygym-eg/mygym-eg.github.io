/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: { 950: '#050608', 900: '#08090C', 850: '#0B0D11', 800: '#101318', 700: '#171B22' },
        neon: { DEFAULT: '#3DFF9E', dim: '#22C97A', deep: '#0E3B27' },
        chrome: { DEFAULT: '#F2F5F4', muted: '#9AA3A0', faint: '#6B7472' },
      },
      fontWeight: { 600: '600', 700: '700', 800: '800' },
      fontFamily: {
        sans: ['Inter', 'Tajawal', 'system-ui', 'sans-serif'],
        display: ['Sora', 'Tajawal', 'Inter', 'sans-serif'],
      },
      boxShadow: {
        glass: '0 1px 0 0 rgba(255,255,255,0.06) inset, 0 20px 60px -30px rgba(0,0,0,0.9)',
        glow: '0 0 0 1px rgba(61,255,158,0.18), 0 12px 40px -12px rgba(61,255,158,0.35)',
      },
      borderRadius: { '2xl': '1.25rem', '3xl': '1.75rem' },
    },
  },
  plugins: [],
}
