const c = n => `rgb(var(--${n}) / <alpha-value>)`;
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: { bg: c('bg'), panel: c('panel'), panel2: c('panel2'), line: c('line'), ink: c('ink'), mute: c('mute'), brand: c('brand'), warn: c('warn'), bad: c('bad'), info: c('info'), vio: c('vio'), cyan: c('cyan') },
      fontFamily: { sans: ['Jost', 'ui-sans-serif', 'system-ui', 'sans-serif'], display: ['"Bodoni Moda"', 'Didot', 'Georgia', 'serif'], serif: ['"Bodoni Moda"', 'Didot', 'Georgia', 'serif'] },
      borderRadius: { none: '0', sm: '1px', DEFAULT: '2px', md: '2px', lg: '2px', xl: '3px', '2xl': '3px', '3xl': '4px', full: '9999px' },
      boxShadow: { glow: '0 0 0 1px rgb(var(--line)), 0 10px 40px -12px rgb(var(--brand) / .35)' },
      keyframes: { marquee: { to: { transform: 'translateX(-50%)' } }, rise: { from: { opacity: 0, transform: 'translateY(8px)' }, to: { opacity: 1, transform: 'none' } }, ping2: { '75%,100%': { transform: 'scale(2.2)', opacity: 0 } } },
      animation: { marquee: 'marquee 38s linear infinite', rise: 'rise .45s ease both', ping2: 'ping2 1.6s cubic-bezier(0,0,.2,1) infinite' },
    },
  },
  plugins: [],
};
