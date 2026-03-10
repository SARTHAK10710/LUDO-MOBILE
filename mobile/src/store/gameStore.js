import { create } from 'zustand';

const useGameStore = create((set, get) => ({
  // Game state
  gameState: null,
  absolutePositions: null,
  myColor: null,
  currentTurn: null,
  diceValue: null,
  diceRolled: false,
  possibleMoves: [],
  isMyTurn: false,

  // Room state
  currentRoom: null,
  roomCode: null,
  players: [],

  // UI state
  isRolling: false,
  gameMessage: '',
  showResult: false,
  gameResult: null,

  // Actions
  setGameState: (state) =>
    set({
      gameState: state,
      currentTurn: state.currentTurn,
      isMyTurn: state.currentTurn === get().myColor,
    }),

  setAbsolutePositions: (positions) => set({ absolutePositions: positions }),

  setMyColor: (color) =>
    set({
      myColor: color,
      isMyTurn: get().currentTurn === color,
    }),

  setDiceResult: (value, moves) =>
    set({
      diceValue: value,
      diceRolled: true,
      possibleMoves: moves || [],
      isRolling: false,
    }),

  setCurrentTurn: (turn) =>
    set({
      currentTurn: turn,
      isMyTurn: turn === get().myColor,
      diceRolled: false,
      diceValue: null,
      possibleMoves: [],
    }),

  setRoom: (roomId, roomCode) =>
    set({
      currentRoom: roomId,
      roomCode: roomCode,
    }),

  setPlayers: (players) => set({ players }),

  setRolling: (rolling) => set({ isRolling: rolling }),

  setGameMessage: (message) => set({ gameMessage: message }),

  setGameResult: (result) =>
    set({
      showResult: true,
      gameResult: result,
    }),

  resetGame: () =>
    set({
      gameState: null,
      absolutePositions: null,
      myColor: null,
      currentTurn: null,
      diceValue: null,
      diceRolled: false,
      possibleMoves: [],
      isMyTurn: false,
      currentRoom: null,
      roomCode: null,
      players: [],
      isRolling: false,
      gameMessage: '',
      showResult: false,
      gameResult: null,
    }),
}));

export default useGameStore;
