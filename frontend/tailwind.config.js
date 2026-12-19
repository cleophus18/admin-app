/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#182230',
        muted: '#667085',
        canvas: '#f5f7fb',
        brand: '#5145e5'
      },
      boxShadow: {
        card: '0 4px 20px rgba(16, 24, 40, 0.045)'
      }
    }
  },
  plugins: []
};
