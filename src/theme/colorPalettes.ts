// Колірні палітри для Material You теми
// Кожна палітра містить 14 відтінків (0-100)

export type ColorRamp = {
  0: string;
  10: string;
  20: string;
  30: string;
  40: string;
  50: string;
  60: string;
  70: string;
  80: string;
  90: string;
  95: string;
  98: string;
  99: string;
  100: string;
};

export type ColorPalette = {
  primary: ColorRamp;
  secondary: ColorRamp;
  tertiary: ColorRamp;
  neutral: ColorRamp;
  neutralVariant: ColorRamp;
};

// Зелена тема (Primary)
export const greenPalette: ColorPalette = {
  primary: {
    0: '#000000',
    10: '#002106',
    20: '#00390f',
    30: '#00531a',
    40: '#006e26',
    50: '#008a33',
    60: '#1fa64a',
    70: '#3fc262',
    80: '#5fdf7a',
    90: '#7efc94',
    95: '#a6ffb8',
    98: '#d0ffd9',
    99: '#e8ffe9',
    100: '#ffffff',
  },
  secondary: {
    0: '#000000',
    10: '#0f1f12',
    20: '#243528',
    30: '#3a4b3e',
    40: '#516355',
    50: '#697c6d',
    60: '#829586',
    70: '#9cb0a0',
    80: '#b7ccbb',
    90: '#d2e8d6',
    95: '#e0f7e4',
    98: '#f0fff3',
    99: '#f8fff9',
    100: '#ffffff',
  },
  tertiary: {
    0: '#000000',
    10: '#001f2a',
    20: '#003546',
    30: '#004d64',
    40: '#006684',
    50: '#0080a5',
    60: '#009ac7',
    70: '#1bb5e8',
    80: '#4dd0fb',
    90: '#7ee9ff',
    95: '#b3f4ff',
    98: '#e0f8ff',
    99: '#f0fcff',
    100: '#ffffff',
  },
  neutral: {
    0: '#000000',
    10: '#1a1c1a',
    20: '#2f312f',
    30: '#454745',
    40: '#5d5f5d',
    50: '#767876',
    60: '#909290',
    70: '#abacab',
    80: '#c7c8c7',
    90: '#e3e4e3',
    95: '#f1f2f1',
    98: '#f9faf9',
    99: '#fcfdfc',
    100: '#ffffff',
  },
  neutralVariant: {
    0: '#000000',
    10: '#151d18',
    20: '#2a322c',
    30: '#404942',
    40: '#586059',
    50: '#717971',
    60: '#8b938b',
    70: '#a5ada6',
    80: '#c1c9c1',
    90: '#dde5dd',
    95: '#ebf3eb',
    98: '#f3fbf3',
    99: '#f6fef6',
    100: '#ffffff',
  },
};

// Фіолетова тема (Secondary)
export const purplePalette: ColorPalette = {
  primary: {
    0: '#000000',
    10: '#2a0054',
    20: '#4a0089',
    30: '#6a00c0',
    40: '#8a00f7',
    50: '#a855f7',
    60: '#c084fc',
    70: '#d8b4fe',
    80: '#e9d5ff',
    90: '#f3e8ff',
    95: '#faf5ff',
    98: '#fef7ff',
    99: '#fffbfe',
    100: '#ffffff',
  },
  secondary: {
    0: '#000000',
    10: '#1f1828',
    20: '#342d3d',
    30: '#4a4354',
    40: '#625a6c',
    50: '#7b7285',
    60: '#958ca0',
    70: '#b0a6bb',
    80: '#ccc2d7',
    90: '#e8def3',
    95: '#f6ecff',
    98: '#fef7ff',
    99: '#fffbfe',
    100: '#ffffff',
  },
  tertiary: {
    0: '#000000',
    10: '#2d1220',
    20: '#442636',
    30: '#5c3c4d',
    40: '#755365',
    50: '#8f6b7f',
    60: '#aa8599',
    70: '#c69fb4',
    80: '#e3bacf',
    90: '#ffd6eb',
    95: '#ffecf3',
    98: '#fff7fa',
    99: '#fffbff',
    100: '#ffffff',
  },
  neutral: {
    0: '#000000',
    10: '#1a1a1a',
    20: '#2f2f2f',
    30: '#454545',
    40: '#5d5d5d',
    50: '#767676',
    60: '#909090',
    70: '#ababab',
    80: '#c7c7c7',
    90: '#e3e3e3',
    95: '#f1f1f1',
    98: '#f9f9f9',
    99: '#fcfcfc',
    100: '#ffffff',
  },
  neutralVariant: {
    0: '#000000',
    10: '#1c1a1e',
    20: '#312f33',
    30: '#474549',
    40: '#5f5d61',
    50: '#78767a',
    60: '#929095',
    70: '#adaab0',
    80: '#c9c6cb',
    90: '#e5e2e7',
    95: '#f3f0f5',
    98: '#fbf8fd',
    99: '#fefbff',
    100: '#ffffff',
  },
};

// Бірюзова тема (Tertiary)
export const tealPalette: ColorPalette = {
  primary: {
    0: '#000000',
    10: '#001f2a',
    20: '#003546',
    30: '#004d64',
    40: '#006684',
    50: '#0080a5',
    60: '#009ac7',
    70: '#1bb5e8',
    80: '#4dd0fb',
    90: '#7ee9ff',
    95: '#b3f4ff',
    98: '#e0f8ff',
    99: '#f0fcff',
    100: '#ffffff',
  },
  secondary: {
    0: '#000000',
    10: '#0f1f1f',
    20: '#243434',
    30: '#3a4b4b',
    40: '#516363',
    50: '#697c7c',
    60: '#829696',
    70: '#9cb1b1',
    80: '#b7cdcd',
    90: '#d2e9e9',
    95: '#e0f7f7',
    98: '#f0ffff',
    99: '#f8ffff',
    100: '#ffffff',
  },
  tertiary: {
    0: '#000000',
    10: '#002106',
    20: '#00390f',
    30: '#00531a',
    40: '#006e26',
    50: '#008a33',
    60: '#1fa64a',
    70: '#3fc262',
    80: '#5fdf7a',
    90: '#7efc94',
    95: '#a6ffb8',
    98: '#d0ffd9',
    99: '#e8ffe9',
    100: '#ffffff',
  },
  neutral: {
    0: '#000000',
    10: '#1a1c1c',
    20: '#2f3131',
    30: '#454747',
    40: '#5d5f5f',
    50: '#767878',
    60: '#909292',
    70: '#abacac',
    80: '#c7c8c8',
    90: '#e3e4e4',
    95: '#f1f2f2',
    98: '#f9fafa',
    99: '#fcfdfd',
    100: '#ffffff',
  },
  neutralVariant: {
    0: '#000000',
    10: '#151d1d',
    20: '#2a3232',
    30: '#404848',
    40: '#586060',
    50: '#717979',
    60: '#8b9393',
    70: '#a5adad',
    80: '#c1c9c9',
    90: '#dde5e5',
    95: '#ebf3f3',
    98: '#f3fbfb',
    99: '#f6fefe',
    100: '#ffffff',
  },
};

// Помилка (Error) - завжди червона
export const errorPalette: ColorRamp = {
  0: '#000000',
  10: '#410002',
  20: '#690005',
  30: '#93000a',
  40: '#ba1a1a',
  50: '#de3730',
  60: '#ff5449',
  70: '#ff897d',
  80: '#ffb4ab',
  90: '#ffdad6',
  95: '#ffedea',
  98: '#fff8f7',
  99: '#fffbff',
  100: '#ffffff',
};

export type ThemeColorName = 'green' | 'purple' | 'teal';

export const colorPalettes: Record<ThemeColorName, ColorPalette> = {
  green: greenPalette,
  purple: purplePalette,
  teal: tealPalette,
};
