import {use} from 'react';

import {ThemeContext} from '../providers/ThemeProvider.js';
import type {ThemeContextValue} from '../providers/ThemeProvider.js';

/** Returns the theme context; all consumers are rendered inside `ThemeProvider`. */
export const useTheme = () => use(ThemeContext) as ThemeContextValue;
