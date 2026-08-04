/** @type {import('tailwindcss').Config} */
export default {
  darkMode: ['class'],
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
	  	extend: {
  		fontFamily: {
  			sans: [
  				'Lora',
  				'Georgia',
  				'Cambria',
  				'Times New Roman',
  				'serif'
  			],
  			display: [
  				'Cormorant Garamond',
  				'Playfair Display',
  				'Georgia',
  				'serif'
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
  			'5xl': ['3rem', { lineHeight: '1.1', letterSpacing: '-0.02em' }],
  			'6xl': ['3.75rem', { lineHeight: '1.1', letterSpacing: '-0.02em' }],
  			'7xl': ['4.5rem', { lineHeight: '1.1', letterSpacing: '-0.02em' }],
  			'8xl': ['6rem', { lineHeight: '1', letterSpacing: '-0.03em' }],
  			'9xl': ['8rem', { lineHeight: '1', letterSpacing: '-0.03em' }]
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
  			lg: 'var(--radius)',
  			md: 'calc(var(--radius) - 2px)',
  			sm: 'calc(var(--radius) - 4px)'
  		},
	  		colors: {
	        'brand-background': '#F9F5EE',
	        'brand-surface': '#FFFCF6',
	        'brand-surface-muted': '#F2E9D9',
	        'brand-text': '#231C15',
	        'brand-text-muted': '#65574B',
	        'brand-accent': '#B88A1F',
	        'brand-accent-hover': '#9B7317',
		        'brand-primary': '#780000',
		        'brand-primary-hover': '#5E0000',
		        // Cultural maximalist tokens (R5): deep maroon ink, saffron accent, immersive maroon panel
		        'brand-ink': '#780000',
		        'brand-saffron': '#C26A1B',
		        'brand-deep': '#1f1712',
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
	  			soft: '0 8px 28px -10px rgba(35, 28, 21, 0.2)',
        elegant: '0 22px 60px -26px rgba(35, 28, 21, 0.35)',
	  			floating: '0 16px 46px -24px rgba(35, 28, 21, 0.4)',
	  			glow: '0 0 20px -5px rgba(197, 160, 40, 0.4)',
	  			'glow-lg': '0 0 40px -10px rgba(197, 160, 40, 0.3)',
	  			primary: '0 0 20px -5px hsl(var(--primary) / 0.4)',
	  			glass: '0 8px 32px 0 rgba(255, 255, 255, 0.37)',
	  			'inset-soft': 'inset 0 1px 0 rgba(255, 255, 255, 0.5)'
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
  			},
  			// Context-preserving content swap: the panel stays, its content changes.
  			// Short travel + short duration so it keeps pace with a swipe.
  			'detail-swap': {
  				'0%': { opacity: '0', transform: 'translateY(6px)' },
  				'100%': { opacity: '1', transform: 'translateY(0)' }
  			},
  			// Above-fold hero entrance: faster than fade-in-up (0.8s feels sluggish
  			// on first paint), fill-mode:both keeps elements invisible during delay.
  			'hero-enter': {
  				'0%': { opacity: '0', transform: 'translateY(16px)' },
  				'100%': { opacity: '1', transform: 'translateY(0)' }
  			},
  			// Cover stagger: opacity-only so it never fights inline transform poses.
  			'cover-enter': {
  				'0%': { opacity: '0' },
  				'100%': { opacity: '1' }
  			}
  		},
  		animation: {
  			'fade-in': 'fade-in 0.6s ease-out',
  			'detail-swap': 'detail-swap 200ms cubic-bezier(0.2, 0, 0, 1)',
  			'fade-in-up': 'fade-in-up 0.8s cubic-bezier(0.16, 1, 0.3, 1)',
  			'hero-enter': 'hero-enter 0.6s cubic-bezier(0.16, 1, 0.3, 1) both',
  			'cover-enter': 'cover-enter 0.5s ease-out both',
  			'slide-up': 'slide-up 0.4s ease-out',
  			'scale-in': 'scale-in 0.3s ease-out',
  			shimmer: 'shimmer 2s infinite',
  			glow: 'glow 2s ease-in-out infinite',
  			float: 'float 4s ease-in-out infinite',
  			'accordion-down': 'accordion-down 0.2s ease-out',
  			'accordion-up': 'accordion-up 0.2s ease-out',
  			marquee: 'marquee 30s linear infinite'
  		},
  		transitionTimingFunction: {
  			// Shared easing for interactive state changes (hover, press, reveal).
  			// Decelerating curve settles instead of snapping; matches fade-in-up.
  			smooth: 'cubic-bezier(0.2, 0, 0, 1)'
  		},
  		backgroundImage: {
  			'gradient-primary': 'linear-gradient(135deg, #C5A028, #A1821D)',
  		}
  	}
  },
  plugins: [require("tailwindcss-animate")]
}
