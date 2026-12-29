import {use} from 'react';

import {ThemeContext} from '../providers/ThemeProvider.js';

export const useTheme = () => use(ThemeContext);
