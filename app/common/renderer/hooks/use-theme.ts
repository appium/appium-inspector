import {use} from 'react';

import {ThemeContext} from '../providers/ThemeProvider.js';
import type {ThemeContextValue} from '../providers/ThemeProvider.js';

// All consumers are rendered inside `ThemeProvider`, so the context is always set
export const useTheme = () => use(ThemeContext) as ThemeContextValue;
