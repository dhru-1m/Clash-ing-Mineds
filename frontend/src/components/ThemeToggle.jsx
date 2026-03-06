import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../hooks/useTheme.js';

export const ThemeToggle = ({ collapsed = false }) => {
    const { theme, toggleTheme } = useTheme();

    return (
        <button
            onClick={toggleTheme}
            aria-label="Toggle theme"
            style={{
                display: 'flex',
                alignItems: 'center',
                gap: collapsed ? 0 : '8px',
                padding: collapsed ? '8px' : '8px 14px',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--border-strong)',
                background: 'var(--bg-elevated)',
                color: 'var(--text-secondary)',
                cursor: 'pointer',
                fontSize: 'var(--text-sm)',
                fontFamily: 'var(--font-body)',
                transition: 'var(--transition)',
                width: collapsed ? 'auto' : '100%',
                justifyContent: collapsed ? 'center' : 'flex-start',
            }}
        >
            {theme === 'dark'
                ? <><Sun size={15} color="var(--warning)" /> {!collapsed && <span>Light</span>}</>
                : <><Moon size={15} color="var(--pop)" /> {!collapsed && <span>Dark</span>}</>
            }
        </button>
    );
};

export default ThemeToggle;
