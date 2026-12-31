/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      fontFamily: { sans: ['Inter', 'ui-sans-serif', 'system-ui', 'sans-serif'] },
      colors: {
        deepnavy: '#0B1F3A',
        navy: '#1E3A8A',
        brand: '#2563EB',
        accent: '#38BDF8',
        white: '#FFFFFF',
        secondary: 'var(--text-secondary)',
        placeholder: 'var(--text-placeholder)',
        'table-header': 'var(--table-header)',
        'icon-default': 'var(--icon-default)',
        'border-strong': 'var(--border-strong)',
        'row-divider': 'var(--row-divider)',
        slate: {
          200: 'var(--border-strong)',
          400: 'var(--text-placeholder)',
          500: 'var(--text-secondary)',
        },
        gold: { DEFAULT: '#E2A93B', light: '#F6D48A', soft: '#FBF1DC', deep: '#A8700F' },
        app: {
          crm: { DEFAULT: '#3B6FEA', light: '#7FA2F5', tint: '#E8F0FE', deep: '#2447B8' },
          hrm: { DEFAULT: '#14B8A6', light: '#5ED8C8', tint: '#E2F8F4', deep: '#0B7F72' },
          dialer: { DEFAULT: '#8B5CF6', light: '#B497FA', tint: '#EFE8FE', deep: '#6538C9' },
          pm: { DEFAULT: '#F0627A', light: '#F7A0AF', tint: '#FDE8EC', deep: '#C23A55' },
        },
      },
      boxShadow: { soft: '0 1px 2px rgba(11,31,58,.04), 0 8px 24px -12px rgba(30,58,138,.12)' },
    },
  },
  plugins: [],
};
