const COLORS = ['red', 'green', 'yellow', 'blue'];

const START_POSITIONS = {
  red: 0,
  green: 13,
  yellow: 26,
  blue: 39,
};

const SAFE_SQUARES = new Set([0, 8, 13, 21, 26, 34, 39, 47]);

const BOARD_SIZE = 52;
const HOME_TURN_POS = 51;
const HOME_COLUMN_LENGTH = 5;
const TOKEN_COUNT = 4;

const IN_BASE = -1;
const IN_HOME = 56;

class LudoEngine {
  static createGame(gameId, players) {
    const gameState = {
      gameId,
      status: 'playing',
      players: {},
      turnOrder: [],
      currentTurnIndex: 0,
      currentTurn: null,
      diceValue: null,
      diceRolled: false,
      consecutiveSixes: 0,
      winner: null,
      finishOrder: [],
      moveHistory: [],
      startedAt: Date.now(),
    };

    for (const player of players) {
      gameState.players[player.color] = {
        userId: player.userId,
        socketId: player.socketId,
        color: player.color,
        tokens: [IN_BASE, IN_BASE, IN_BASE, IN_BASE],
        tokensHome: 0,
        connected: true,
      };
      gameState.turnOrder.push(player.color);
    }

    gameState.currentTurn = gameState.turnOrder[0];
    return gameState;
  }

  static rollDice(gameState, color) {
    if (gameState.status !== 'playing') {
      return { valid: false, message: 'Game is not in progress' };
    }

    if (gameState.currentTurn !== color) {
      return { valid: false, message: 'Not your turn' };
    }

    if (gameState.diceRolled) {
      return { valid: false, message: 'Dice already rolled this turn' };
    }

    const diceValue = Math.floor(Math.random() * 6) + 1;
    gameState.diceValue = diceValue;
    gameState.diceRolled = true;

    const possibleMoves = LudoEngine.getPossibleMoves(gameState, color, diceValue);

    if (possibleMoves.length === 0) {
      LudoEngine.nextTurn(gameState, diceValue);
      return {
        valid: true,
        diceValue,
        possibleMoves: [],
        autoPassTurn: true,
        message: 'No valid moves available, turn passed',
      };
    }

    return {
      valid: true,
      diceValue,
      possibleMoves,
      autoPassTurn: false,
    };
  }

  static getPossibleMoves(gameState, color, diceValue) {
    const player = gameState.players[color];
    const moves = [];

    for (let tokenIndex = 0; tokenIndex < TOKEN_COUNT; tokenIndex++) {
      const currentPos = player.tokens[tokenIndex];

      if (currentPos === IN_BASE) {
        if (diceValue === 6) {
          moves.push({
            tokenIndex,
            from: IN_BASE,
            to: 0,
            type: 'enter',
          });
        }
        continue;
      }

      if (currentPos === IN_HOME) {
        continue;
      }

      const newPos = currentPos + diceValue;

      if (newPos > IN_HOME) {
        continue;
      }

      if (newPos === IN_HOME) {
        moves.push({
          tokenIndex,
          from: currentPos,
          to: IN_HOME,
          type: 'home',
        });
        continue;
      }

      if (newPos > HOME_TURN_POS) {
        moves.push({
          tokenIndex,
          from: currentPos,
          to: newPos,
          type: 'home_column',
        });
        continue;
      }

      moves.push({
        tokenIndex,
        from: currentPos,
        to: newPos,
        type: 'move',
      });
    }

    return moves;
  }

  static moveToken(gameState, color, tokenIndex) {
    if (gameState.status !== 'playing') {
      return { valid: false, message: 'Game is not in progress' };
    }

    if (gameState.currentTurn !== color) {
      return { valid: false, message: 'Not your turn' };
    }

    if (!gameState.diceRolled) {
      return { valid: false, message: 'Roll the dice first' };
    }

    const diceValue = gameState.diceValue;
    const possibleMoves = LudoEngine.getPossibleMoves(gameState, color, diceValue);
    const move = possibleMoves.find((m) => m.tokenIndex === tokenIndex);

    if (!move) {
      return { valid: false, message: 'Invalid move for this token' };
    }

    const player = gameState.players[color];
    const oldPos = player.tokens[tokenIndex];
    let capturedToken = null;

    if (move.type === 'enter') {
      player.tokens[tokenIndex] = 0;

      capturedToken = LudoEngine.checkCapture(gameState, color, 0);
    } else if (move.type === 'home') {
      player.tokens[tokenIndex] = IN_HOME;
      player.tokensHome += 1;

      if (player.tokensHome === TOKEN_COUNT) {
        gameState.finishOrder.push(color);

        const activePlayers = gameState.turnOrder.filter((c) => {
          return gameState.players[c].tokensHome < TOKEN_COUNT;
        });

        if (activePlayers.length <= 1) {
          for (const remaining of activePlayers) {
            if (!gameState.finishOrder.includes(remaining)) {
              gameState.finishOrder.push(remaining);
            }
          }
          gameState.status = 'finished';
          gameState.winner = gameState.finishOrder[0];
        }
      }
    } else if (move.type === 'home_column') {
      player.tokens[tokenIndex] = move.to;
    } else {
      player.tokens[tokenIndex] = move.to;

      capturedToken = LudoEngine.checkCapture(gameState, color, move.to);
    }

    gameState.moveHistory.push({
      color,
      tokenIndex,
      from: oldPos,
      to: player.tokens[tokenIndex],
      diceValue,
      captured: capturedToken,
      timestamp: Date.now(),
    });

    if (gameState.status === 'playing') {
      if (diceValue === 6 && gameState.consecutiveSixes < 2) {
        if (player.tokensHome < TOKEN_COUNT) {
          gameState.consecutiveSixes += 1;
          gameState.diceRolled = false;
          gameState.diceValue = null;
        } else {
          LudoEngine.nextTurn(gameState, diceValue);
        }
      } else {
        if (diceValue === 6) {
          gameState.consecutiveSixes += 1;
        }
        LudoEngine.nextTurn(gameState, diceValue);
      }
    }

    if (capturedToken && gameState.status === 'playing' && diceValue !== 6) {
      gameState.currentTurnIndex = gameState.turnOrder.indexOf(color);
      gameState.currentTurn = color;
      gameState.diceRolled = false;
      gameState.diceValue = null;
      gameState.consecutiveSixes = 0;
    }

    return {
      valid: true,
      move: {
        color,
        tokenIndex,
        from: oldPos,
        to: player.tokens[tokenIndex],
        diceValue,
        type: move.type,
      },
      captured: capturedToken,
      gameState: LudoEngine.getPublicState(gameState),
    };
  }

  static checkCapture(gameState, movingColor, relativePos) {
    if (relativePos >= BOARD_SIZE || relativePos < 0) {
      return null;
    }

    const absolutePos = (relativePos + START_POSITIONS[movingColor]) % BOARD_SIZE;

    if (SAFE_SQUARES.has(absolutePos)) {
      return null;
    }

    for (const otherColor of COLORS) {
      if (otherColor === movingColor) continue;

      const otherPlayer = gameState.players[otherColor];
      if (!otherPlayer) continue;

      for (let i = 0; i < TOKEN_COUNT; i++) {
        const otherRelPos = otherPlayer.tokens[i];
        if (otherRelPos === IN_BASE || otherRelPos === IN_HOME || otherRelPos >= BOARD_SIZE) {
          continue;
        }

        const otherAbsPos = (otherRelPos + START_POSITIONS[otherColor]) % BOARD_SIZE;

        if (otherAbsPos === absolutePos) {
          otherPlayer.tokens[i] = IN_BASE;
          return {
            color: otherColor,
            tokenIndex: i,
            position: otherRelPos,
          };
        }
      }
    }

    return null;
  }

  static nextTurn(gameState, diceValue) {
    gameState.diceRolled = false;
    gameState.diceValue = null;

    if (diceValue !== 6) {
      gameState.consecutiveSixes = 0;
    }

    if (gameState.consecutiveSixes >= 3) {
      gameState.consecutiveSixes = 0;

      const currentColor = gameState.currentTurn;
      const player = gameState.players[currentColor];

      for (let i = gameState.moveHistory.length - 1; i >= 0; i--) {
        const lastMove = gameState.moveHistory[i];
        if (lastMove.color === currentColor) {
          const tokenPos = player.tokens[lastMove.tokenIndex];
          if (tokenPos >= 0 && tokenPos < BOARD_SIZE) {
            player.tokens[lastMove.tokenIndex] = IN_BASE;
          }
          break;
        }
      }
    }

    let attempts = 0;
    do {
      gameState.currentTurnIndex = (gameState.currentTurnIndex + 1) % gameState.turnOrder.length;
      gameState.currentTurn = gameState.turnOrder[gameState.currentTurnIndex];
      attempts++;
    } while (
      gameState.players[gameState.currentTurn].tokensHome >= TOKEN_COUNT &&
      attempts < gameState.turnOrder.length
    );

    if (attempts >= gameState.turnOrder.length) {
      gameState.status = 'finished';
    }
  }

  static handleDisconnect(gameState, color) {
    if (!gameState.players[color]) return;

    gameState.players[color].connected = false;

    if (gameState.currentTurn === color) {
      LudoEngine.nextTurn(gameState, 0);
    }
  }

  static handleReconnect(gameState, color, socketId) {
    if (!gameState.players[color]) return;

    gameState.players[color].connected = true;
    gameState.players[color].socketId = socketId;
  }

  static getPublicState(gameState) {
    const publicPlayers = {};
    for (const [color, player] of Object.entries(gameState.players)) {
      publicPlayers[color] = {
        userId: player.userId,
        color: player.color,
        tokens: [...player.tokens],
        tokensHome: player.tokensHome,
        connected: player.connected,
      };
    }

    return {
      gameId: gameState.gameId,
      status: gameState.status,
      players: publicPlayers,
      currentTurn: gameState.currentTurn,
      diceValue: gameState.diceValue,
      diceRolled: gameState.diceRolled,
      winner: gameState.winner,
      finishOrder: gameState.finishOrder,
    };
  }

  static relativeToAbsolute(relativePos, color) {
    if (relativePos === IN_BASE || relativePos === IN_HOME) {
      return relativePos;
    }
    if (relativePos >= BOARD_SIZE) {
      return relativePos;
    }
    return (relativePos + START_POSITIONS[color]) % BOARD_SIZE;
  }

  static getAbsolutePositions(gameState) {
    const positions = {};
    for (const [color, player] of Object.entries(gameState.players)) {
      positions[color] = player.tokens.map((pos) =>
        LudoEngine.relativeToAbsolute(pos, color)
      );
    }
    return positions;
  }
}

module.exports = LudoEngine;
