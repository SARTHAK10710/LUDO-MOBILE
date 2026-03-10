// Ludo board constants - 4 player configuration
export const COLORS = {
  RED: 'red',
  GREEN: 'green',
  YELLOW: 'yellow',
  BLUE: 'blue',
};

export const COLOR_CODES = {
  red: '#E53935',
  green: '#43A047',
  yellow: '#FDD835',
  blue: '#1E88E5',
};

export const COLOR_LIGHT = {
  red: '#FFCDD2',
  green: '#C8E6C9',
  yellow: '#FFF9C4',
  blue: '#BBDEFB',
};

// Board size is 15x15 grid
export const BOARD_SIZE = 15;

// Token positions in base (relative to board grid)
export const BASE_POSITIONS = {
  red: [
    { row: 1, col: 1 },
    { row: 1, col: 4 },
    { row: 4, col: 1 },
    { row: 4, col: 4 },
  ],
  green: [
    { row: 1, col: 10 },
    { row: 1, col: 13 },
    { row: 4, col: 10 },
    { row: 4, col: 13 },
  ],
  yellow: [
    { row: 10, col: 10 },
    { row: 10, col: 13 },
    { row: 13, col: 10 },
    { row: 13, col: 13 },
  ],
  blue: [
    { row: 10, col: 1 },
    { row: 10, col: 4 },
    { row: 13, col: 1 },
    { row: 13, col: 4 },
  ],
};

// The shared path mapped to grid coordinates (52 squares)
// Starting from red's start position (absolute position 0), going clockwise
export const BOARD_PATH = [
  // Red start → going right (top row)
  { row: 6, col: 1 },  // 0 - Red start (safe)
  { row: 6, col: 2 },  // 1
  { row: 6, col: 3 },  // 2
  { row: 6, col: 4 },  // 3
  { row: 6, col: 5 },  // 4
  { row: 5, col: 6 },  // 5
  { row: 4, col: 6 },  // 6
  { row: 3, col: 6 },  // 7
  { row: 2, col: 6 },  // 8 - Safe star
  { row: 1, col: 6 },  // 9
  { row: 0, col: 6 },  // 10
  { row: 0, col: 7 },  // 11
  { row: 0, col: 8 },  // 12
  { row: 1, col: 8 },  // 13 - Green start (safe)
  { row: 2, col: 8 },  // 14
  { row: 3, col: 8 },  // 15
  { row: 4, col: 8 },  // 16
  { row: 5, col: 8 },  // 17
  { row: 6, col: 9 },  // 18
  { row: 6, col: 10 }, // 19
  { row: 6, col: 11 }, // 20
  { row: 6, col: 12 }, // 21 - Safe star
  { row: 6, col: 13 }, // 22
  { row: 6, col: 14 }, // 23
  { row: 7, col: 14 }, // 24
  { row: 8, col: 14 }, // 25
  { row: 8, col: 13 }, // 26 - Yellow start (safe)
  { row: 8, col: 12 }, // 27
  { row: 8, col: 11 }, // 28
  { row: 8, col: 10 }, // 29
  { row: 8, col: 9 },  // 30
  { row: 9, col: 8 },  // 31
  { row: 10, col: 8 }, // 32
  { row: 11, col: 8 }, // 33
  { row: 12, col: 8 }, // 34 - Safe star
  { row: 13, col: 8 }, // 35
  { row: 14, col: 8 }, // 36
  { row: 14, col: 7 }, // 37
  { row: 14, col: 6 }, // 38
  { row: 13, col: 6 }, // 39 - Blue start (safe)
  { row: 12, col: 6 }, // 40
  { row: 11, col: 6 }, // 41
  { row: 10, col: 6 }, // 42
  { row: 9, col: 6 },  // 43
  { row: 8, col: 5 },  // 44
  { row: 8, col: 4 },  // 45
  { row: 8, col: 3 },  // 46
  { row: 8, col: 2 },  // 47 - Safe star
  { row: 8, col: 1 },  // 48
  { row: 8, col: 0 },  // 49
  { row: 7, col: 0 },  // 50
  { row: 6, col: 0 },  // 51
];

// Home column paths (4 coloured squares: positions 52-55)
// Position 56 = IN_HOME = centre (rendered separately)
export const HOME_COLUMNS = {
  red: [
    { row: 7, col: 1 },  // pos 52
    { row: 7, col: 2 },  // pos 53
    { row: 7, col: 3 },  // pos 54
    { row: 7, col: 4 },  // pos 55
  ],
  green: [
    { row: 1, col: 7 },  // pos 52
    { row: 2, col: 7 },  // pos 53
    { row: 3, col: 7 },  // pos 54
    { row: 4, col: 7 },  // pos 55
  ],
  yellow: [
    { row: 7, col: 13 }, // pos 52
    { row: 7, col: 12 }, // pos 53
    { row: 7, col: 11 }, // pos 54
    { row: 7, col: 10 }, // pos 55
  ],
  blue: [
    { row: 13, col: 7 }, // pos 52
    { row: 12, col: 7 }, // pos 53
    { row: 11, col: 7 }, // pos 54
    { row: 10, col: 7 }, // pos 55
  ],
};

// Safe squares (absolute positions)
export const SAFE_SQUARES = new Set([0, 8, 13, 21, 26, 34, 39, 47]);

// Starting positions (absolute) for each color
export const START_POSITIONS = {
  red: 0,
  green: 13,
  yellow: 26,
  blue: 39,
};

// Token state constants
export const IN_BASE = -1;
export const IN_HOME = 56;
export const BOARD_TRACK_SIZE = 52;
export const HOME_TURN_POS = 51;
