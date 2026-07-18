/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ['class'],
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
	  	extend: {
  		fontFamily: {
  			sans: [
  				'Inter',
  				'system-ui',
  				'-apple-system',
  				'BlinkMacSystemFont',
  				'Segoe UI',
  				'Roboto',
  				'Helvetica Neue',
  				'Arial',
  				'sans-serif'
  			],
  			display: [
  				'SF Pro Display',
  				'Inter',
  				'system-ui',
  				'sans-serif'
  			],
  			mono: [
  				'JetBrains Mono',
  				'Fira Code',
  				'Consolas',
  				'monospace'
  			]
  		},
  		fontSize: {
  			'2xs': ['0.625rem', { lineHeight: '0.75rem' }],
  			'3xl': ['1.875rem', { lineHeight: '2.25rem', letterSpacing: '-0.02em' }],
  			'4xl': ['2.25rem', { lineHeight: '2.5rem', letterSpacing: '-0.02em' }],
  			'5xl': ['3rem', { lineHeight: '1.1', letterSpacing: '-0.03em' }],
  			'6xl': ['3.75rem', { lineHeight: '1.1', letterSpacing: '-0.03em' }],
  			'7xl': ['4.5rem', { lineHeight: '1.1', letterSpacing: '-0.04em' }],
  			'8xl': ['6rem', { lineHeight: '1', letterSpacing: '-0.04em' }],
  			'9xl': ['8rem', { lineHeight: '1', letterSpacing: '-0.04em' }]
  		},
  		spacing: {
  			'18': '4.5rem',
  			'72': '18rem',
  			'84': '21rem',
  			'96': '24rem',
  			'128': '32rem',
  			'touch': '44px'
  		},
  		minHeight: {
  			'touch': '44px'
  		},
  		minWidth: {
  			'touch': '44px'
  		},
  		borderRadius: {
  			'4xl': '2rem',
  			'5xl': '2.5rem',
  			lg: '1.25rem',
  			md: '1rem',
  			sm: '0.75rem'
  		},
	  		colors: {
	        'brand-background': '#ffffff',
	        'brand-surface': 'rgba(255, 255, 255, 0.7)',
	        'brand-surface-muted': 'rgba(242, 242, 247, 0.8)',
	        'brand-text': '#1d1d1f',
	        'brand-text-muted': '#86868b',
	        'brand-accent': '#0071e3',
	        'brand-accent-hover': '#0077ed',
		        'brand-primary': '#000000',
		        'brand-primary-hover': '#333333',
		        // Apple-inspired palette
		        'apple-blue': '#0071e3',
		        'apple-gray': '#86868b',
		        'apple-light-gray': '#f5f5f7',
  			background: 'hsl(var(--background))',
  			foreground: 'hsl(var(--foreground))',
  			muted: {
  				DEFAULT: 'hsl(var(--muted))',
  				foreground: 'hsl(var(--muted-foreground))'
  			},
  			primary: {
  				DEFAULT: 'hsl(var(--primary))',
  				foreground: 'hsl(var(--primary-foreground))'
  			},
  			border: 'hsl(var(--border))',
  			ring: 'hsl(var(--ring))',
  			card: {
  				DEFAULT: 'hsl(var(--card))',
  				foreground: 'hsl(var(--card-foreground))'
  			},
  			popover: {
  				DEFAULT: 'hsl(var(--popover))',
  				foreground: 'hsl(var(--popover-foreground))'
  			},
  			secondary: {
  				DEFAULT: 'hsl(var(--secondary))',
  				foreground: 'hsl(var(--secondary-foreground))'
  			},
  			accent: {
  				DEFAULT: 'hsl(var(--accent))',
  				foreground: 'hsl(var(--accent-foreground))'
  			},
  			destructive: {
  				DEFAULT: 'hsl(var(--destructive))',
  				foreground: 'hsl(var(--destructive-foreground))'
  			},
  			input: 'hsl(var(--input))',
  			chart: {
  				'1': 'hsl(var(--chart-1))',
  				'2': 'hsl(var(--chart-2))',
  				'3': 'hsl(var(--chart-3))',
  				'4': 'hsl(var(--chart-4))',
  				'5': 'hsl(var(--chart-5))'
  			},
  			sidebar: {
  				DEFAULT: 'hsl(var(--sidebar-background))',
  				foreground: 'hsl(var(--sidebar-foreground))',
  				primary: 'hsl(var(--sidebar-primary))',
  				'primary-foreground': 'hsl(var(--sidebar-primary-foreground))',
  				accent: 'hsl(var(--sidebar-accent))',
  				'accent-foreground': 'hsl(var(--sidebar-accent-foreground))',
  				border: 'hsl(var(--sidebar-border))',
  				ring: 'hsl(var(--sidebar-ring))'
  			}
  		},
	  		boxShadow: {
	  			soft: '0 4px 12px rgba(0, 0, 0, 0.05)',
        elegant: '0 20px 40px rgba(0, 0, 0, 0.1)',
	  			floating: '0 30px 60px rgba(0, 0, 0, 0.12)',
	  			glow: '0 0 20px -5px rgba(0, 113, 227, 0.4)',
	  			'glow-lg': '0 0 40px -10px rgba(0, 113, 227, 0.3)',
	  			primary: '0 0 20px -5px hsl(var(--primary) / 0.4)',
	  			glass: '0 8px 32px 0 rgba(0, 0, 0, 0.08)',
	  			'inset-soft': 'inset 0 1px 0 rgba(255, 255, 255, 0.1)'
	  		},
  		keyframes: {
  			'fade-in': {
  				'0%': { opacity: '0' },
  				'100%': { opacity: '1' }
  			},
  			'fade-in-up': {
  				'0%': { opacity: '0', transform: 'translateY(20px)' },
  				'100%': { opacity: '1', transform: 'translateY(0)' }
  			},
  			'slide-up': {
  				'0%': { transform: 'translateY(20px)', opacity: '0' },
  				'100%': { transform: 'translateY(0)', opacity: '1' }
  			},
  			'scale-in': {
  				'0%': { transform: 'scale(0.95)', opacity: '0' },
  				'100%': { transform: 'scale(1)', opacity: '1' }
  			},
  			shimmer: {
  				'0%': { transform: 'translateX(-100%)' },
  				'100%': { transform: 'translateX(100%)' }
  			},
  			glow: {
  				'0%, 100%': { boxShadow: '0 0 20px -5px rgba(197, 160, 40, 0.4)' },
  				'50%': { boxShadow: '0 0 40px -5px rgba(197, 160, 40, 0.6)' }
  			},
  			float: {
  				'0%, 100%': { transform: 'translateY(0px)' },
  				'50%': { transform: 'translateY(-10px)' }
  			},
  			'accordion-down': {
  				from: { height: '0' },
  				to: { height: 'var(--radix-accordion-content-height)' }
  			},
  			'accordion-up': {
  				from: { height: 'var(--radix-accordion-content-height)' },
  				to: { height: '0' }
  			},
  			marquee: {
  				'0%': { transform: 'translateX(0)' },
  				'100%': { transform: 'translateX(-50%)' }
  			}
  		},
  		animation: {
  			'fade-in': 'fade-in 0.6s ease-out',
  			'fade-in-up': 'fade-in-up 0.8s cubic-bezier(0.16, 1, 0.3, 1)',
  			'slide-up': 'slide-up 0.4s ease-out',
  			'scale-in': 'scale-in 0.3s ease-out',
  			shimmer: 'shimmer 2s infinite',
  			glow: 'glow 2s ease-in-out infinite',
  			float: 'float 4s ease-in-out infinite',
  			'accordion-down': 'accordion-down 0.2s ease-out',
  			'accordion-up': 'accordion-up 0.2s ease-out',
  			marquee: 'marquee 30s linear infinite'
  		},
  		backgroundImage: {
  			'gradient-primary': 'linear-gradient(135deg, #C5A028, #A1821D)',
  		}
  	}
  },
  plugins: [require("tailwindcss-animate")]
}
