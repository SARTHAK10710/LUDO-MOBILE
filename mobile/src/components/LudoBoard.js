import React, { useEffect, useRef, useMemo } from 'react';
import { View, TouchableOpacity, StyleSheet, Animated } from 'react-native';
import Svg, {
  Rect,
  Circle,
  G,
} from 'react-native-svg';
import {
  COLOR_CODES,
  COLOR_LIGHT,
  BOARD_PATH,
  HOME_COLUMNS,
  BASE_POSITIONS,
  SAFE_SQUARES,
  START_POSITIONS,
  IN_BASE,
  IN_HOME,
  BOARD_TRACK_SIZE,
} from '../config/boardConstants';

// Animated Circle component for smooth token transitions
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

/**
 * Individual animated token component
 */
const AnimatedToken = ({
  cx,
  cy,
  radius,
  color,
  movable,
  cellSize,
}) => {
  const animX = useRef(new Animated.Value(cx)).current;
  const animY = useRef(new Animated.Value(cy)).current;
  const pulseAnim = useRef(new Animated.Value(1)).current;

  // Animate position changes
  useEffect(() => {
    Animated.parallel([
      Animated.spring(animX, {
        toValue: cx,
        tension: 80,
        friction: 12,
        useNativeDriver: false,
      }),
      Animated.spring(animY, {
        toValue: cy,
        tension: 80,
        friction: 12,
        useNativeDriver: false,
      }),
    ]).start();
  }, [cx, cy]);

  // Pulse animation for movable tokens
  useEffect(() => {
    if (movable) {
      const pulse = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.2,
            duration: 600,
            useNativeDriver: false,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 600,
            useNativeDriver: false,
          }),
        ])
      );
      pulse.start();
      return () => pulse.stop();
    } else {
      pulseAnim.setValue(1);
    }
  }, [movable]);

  const indicatorRadius = Animated.multiply(
    pulseAnim,
    radius + 4,
  );

  return (
    <G>
      {/* Shadow */}
      <AnimatedCircle
        cx={Animated.add(animX, 1)}
        cy={Animated.add(animY, 1)}
        r={radius}
        fill="rgba(0,0,0,0.2)"
      />
      {/* Token body */}
      <AnimatedCircle
        cx={animX}
        cy={animY}
        r={radius}
        fill={COLOR_CODES[color]}
        stroke={movable ? '#FFD700' : '#fff'}
        strokeWidth={movable ? 3 : 1.5}
      />
      {/* Inner circle */}
      <AnimatedCircle
        cx={animX}
        cy={animY}
        r={radius * 0.5}
        fill="#fff"
        opacity={0.4}
      />
      {/* Movable indicator ring */}
      {movable && (
        <AnimatedCircle
          cx={animX}
          cy={animY}
          r={indicatorRadius}
          fill="none"
          stroke="#FFD700"
          strokeWidth={2}
          strokeDasharray="4,4"
          opacity={0.8}
        />
      )}
    </G>
  );
};

const LudoBoard = ({
  size,
  gameState,
  myColor,
  possibleMoves,
  diceRolled,
  isMyTurn,
  onMoveToken,
}) => {
  const cellSize = size / 15;
  const tokenRadius = cellSize * 0.32;

  // Get token positions for rendering
  const getTokenRenderPositions = () => {
    if (!gameState?.players) return {};

    const positions = {};
    const colors = ['red', 'green', 'yellow', 'blue'];

    for (const color of colors) {
      const player = gameState.players[color];
      if (!player) continue;

      positions[color] = player.tokens.map((relPos, idx) => {
        if (relPos === IN_BASE) {
          // Token is in base
          return {
            type: 'base',
            gridPos: BASE_POSITIONS[color][idx],
            tokenIndex: idx,
          };
        }

        if (relPos === IN_HOME) {
          // Token reached home (center) - place in respective quadrant of the center
          let hRow = 7, hCol = 7;
          if (color === 'red') { hRow = 6.4; hCol = 6.4; }
          else if (color === 'green') { hRow = 6.4; hCol = 7.6; }
          else if (color === 'yellow') { hRow = 7.6; hCol = 7.6; }
          else if (color === 'blue') { hRow = 7.6; hCol = 6.4; }

          return {
            type: 'home',
            gridPos: { row: hRow, col: hCol },
            tokenIndex: idx,
          };
        }

        if (relPos >= BOARD_TRACK_SIZE) {
          // Token is in home column (positions 52-55)
          const homeIdx = relPos - BOARD_TRACK_SIZE;
          return {
            type: 'homeColumn',
            gridPos: HOME_COLUMNS[color][homeIdx],
            tokenIndex: idx,
          };
        }

        // Token on shared track - convert relative to absolute
        const absPos = (relPos + START_POSITIONS[color]) % BOARD_TRACK_SIZE;
        return {
          type: 'track',
          gridPos: BOARD_PATH[absPos],
          tokenIndex: idx,
        };
      });
    }

    return positions;
  };

  const tokenPositions = getTokenRenderPositions();

  // Check if a token can be moved
  const canMoveToken = (color, tokenIndex) => {
    if (!isMyTurn || !diceRolled || color !== myColor) return false;
    return possibleMoves.some((m) => m.tokenIndex === tokenIndex);
  };

  // Draw the board base areas (colored corners)
  const renderBaseAreas = () => {
    const bases = [
      { color: 'red', x: 0, y: 0 },
      { color: 'green', x: 9, y: 0 },
      { color: 'yellow', x: 9, y: 9 },
      { color: 'blue', x: 0, y: 9 },
    ];

    return bases.map(({ color, x, y }) => (
      <G key={`base-${color}`}>
        {/* Base background */}
        <Rect
          x={x * cellSize}
          y={y * cellSize}
          width={cellSize * 6}
          height={cellSize * 6}
          fill={COLOR_CODES[color]}
          rx={cellSize * 0.3}
        />
        {/* Inner white area for tokens */}
        <Rect
          x={(x + 0.6) * cellSize}
          y={(y + 0.6) * cellSize}
          width={cellSize * 4.8}
          height={cellSize * 4.8}
          fill="#fff"
          rx={cellSize * 0.2}
        />
        {/* Base token circles */}
        {BASE_POSITIONS[color].map((pos, idx) => (
          <Circle
            key={`base-circle-${color}-${idx}`}
            cx={(pos.col + 0.5) * cellSize}
            cy={(pos.row + 0.5) * cellSize}
            r={tokenRadius * 0.8}
            fill={COLOR_LIGHT[color]}
            stroke={COLOR_CODES[color]}
            strokeWidth={1.5}
          />
        ))}
      </G>
    ));
  };

  // Draw the track squares
  const renderTrack = () => {
    return BOARD_PATH.map((pos, idx) => {
      let fillColor = '#fff';
      let isSafe = SAFE_SQUARES.has(idx);

      // Color the starting squares
      if (idx === START_POSITIONS.red) fillColor = COLOR_LIGHT.red;
      else if (idx === START_POSITIONS.green) fillColor = COLOR_LIGHT.green;
      else if (idx === START_POSITIONS.yellow) fillColor = COLOR_LIGHT.yellow;
      else if (idx === START_POSITIONS.blue) fillColor = COLOR_LIGHT.blue;

      return (
        <G key={`track-${idx}`}>
          <Rect
            x={pos.col * cellSize}
            y={pos.row * cellSize}
            width={cellSize}
            height={cellSize}
            fill={fillColor}
            stroke="#ccc"
            strokeWidth={0.5}
          />
          {isSafe && (
            <Circle
              cx={(pos.col + 0.5) * cellSize}
              cy={(pos.row + 0.5) * cellSize}
              r={cellSize * 0.15}
              fill="#FFD700"
              opacity={0.6}
            />
          )}
        </G>
      );
    });
  };

  // Draw home columns
  const renderHomeColumns = () => {
    const columns = [];
    for (const color of ['red', 'green', 'yellow', 'blue']) {
      HOME_COLUMNS[color].forEach((pos, idx) => {
        columns.push(
          <Rect
            key={`home-col-${color}-${idx}`}
            x={pos.col * cellSize}
            y={pos.row * cellSize}
            width={cellSize}
            height={cellSize}
            fill={COLOR_LIGHT[color]}
            stroke={COLOR_CODES[color]}
            strokeWidth={0.5}
          />
        );
      });
    }
    return columns;
  };

  // Draw center home triangle
  const renderCenter = () => {
    return (
      <G>
        <Rect
          x={6 * cellSize}
          y={6 * cellSize}
          width={cellSize * 3}
          height={cellSize * 3}
          fill="#f5f5f5"
          stroke="#ddd"
          strokeWidth={1}
        />
        {/* Colored triangles in center */}
        {['red', 'green', 'yellow', 'blue'].map((color, idx) => (
          <G key={`center-${color}`}>
            <Rect
              x={(6 + (idx === 1 || idx === 2 ? 1.5 : 0)) * cellSize}
              y={(6 + (idx === 2 || idx === 3 ? 1.5 : 0)) * cellSize}
              width={cellSize * 1.5}
              height={cellSize * 1.5}
              fill={COLOR_CODES[color]}
              opacity={0.8}
            />
          </G>
        ))}
      </G>
    );
  };

  // Draw tokens with animation
  const renderTokens = () => {
    const elements = [];
    const colors = ['red', 'green', 'yellow', 'blue'];

    // Track how many tokens are at each position to offset them
    const positionCounts = {};

    for (const color of colors) {
      const colorTokens = tokenPositions[color];
      if (!colorTokens) continue;

      colorTokens.forEach((token, idx) => {
        const { gridPos } = token;
        if (!gridPos) return;

        const posKey = `${gridPos.row}-${gridPos.col}`;
        if (!positionCounts[posKey]) positionCounts[posKey] = [];
        positionCounts[posKey].push({ color, idx, token });
      });
    }

    // Render animated tokens with offset for stacking
    for (const [posKey, tokens] of Object.entries(positionCounts)) {
      tokens.forEach((tokenInfo, stackIdx) => {
        const { color, idx, token } = tokenInfo;
        const offsetX = tokens.length > 1 ? (stackIdx % 2) * tokenRadius * 0.8 - tokenRadius * 0.4 : 0;
        const offsetY = tokens.length > 1 ? Math.floor(stackIdx / 2) * tokenRadius * 0.8 - tokenRadius * 0.4 : 0;

        const cx = (token.gridPos.col + 0.5) * cellSize + offsetX;
        const cy = (token.gridPos.row + 0.5) * cellSize + offsetY;
        const movable = canMoveToken(color, idx);

        elements.push(
          <AnimatedToken
            key={`token-${color}-${idx}`}
            cx={cx}
            cy={cy}
            radius={tokenRadius}
            color={color}
            movable={movable}
            cellSize={cellSize}
          />
        );
      });
    }

    return elements;
  };

  // Handle token touch — improved proximity detection
  const handleBoardPress = (event) => {
    if (!isMyTurn || !diceRolled) return;

    const { locationX, locationY } = event.nativeEvent;

    // Find the closest movable token within a generous touch radius
    const myTokens = tokenPositions[myColor];
    if (!myTokens) return;

    let closestToken = null;
    let closestDist = Infinity;
    const touchRadius = cellSize * 1.2; // Generous touch radius (1.2 cells)

    for (const token of myTokens) {
      if (!token.gridPos) continue;
      if (!canMoveToken(myColor, token.tokenIndex)) continue;

      const tokenCenterX = (token.gridPos.col + 0.5) * cellSize;
      const tokenCenterY = (token.gridPos.row + 0.5) * cellSize;

      const dx = locationX - tokenCenterX;
      const dy = locationY - tokenCenterY;
      const dist = Math.sqrt(dx * dx + dy * dy);

      if (dist < touchRadius && dist < closestDist) {
        closestDist = dist;
        closestToken = token;
      }
    }

    if (closestToken) {
      onMoveToken(closestToken.tokenIndex);
    }
  };

  return (
    <TouchableOpacity
      activeOpacity={1}
      onPress={handleBoardPress}
      style={[styles.container, { width: size, height: size }]}>
      <Svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        {/* Board background */}
        <Rect x={0} y={0} width={size} height={size} fill="#f5f0e1" rx={8} />

        {/* Track squares */}
        {renderTrack()}

        {/* Home columns */}
        {renderHomeColumns()}

        {/* Base areas */}
        {renderBaseAreas()}

        {/* Center */}
        {renderCenter()}

        {/* Tokens (animated) */}
        {renderTokens()}
      </Svg>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    borderRadius: 8,
    overflow: 'hidden',
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
});

export default LudoBoard;
