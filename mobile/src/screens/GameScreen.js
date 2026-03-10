import React, { useEffect, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
  Alert,
  Animated,
} from 'react-native';
import useGameStore from '../store/gameStore';
import { rollDice, moveToken, disconnectSocket } from '../services/socketService';
import { COLOR_CODES, COLOR_LIGHT } from '../config/boardConstants';
import LudoBoard from '../components/LudoBoard';
import DiceView from '../components/DiceView';
import soundManager from '../services/soundManager';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const BOARD_SIZE = SCREEN_WIDTH - 20;

const GameScreen = ({ navigation, route }) => {
  const {
    gameState,
    myColor,
    currentTurn,
    diceValue,
    diceRolled,
    possibleMoves,
    isMyTurn,
    gameMessage,
    showResult,
    gameResult,
    players,
    isRolling,
    setRolling,
    resetGame,
  } = useGameStore();

  // Track previous values for sound triggers
  const prevTurnRef = useRef(currentTurn);
  const prevDiceRef = useRef(diceValue);
  const prevShowResultRef = useRef(showResult);

  useEffect(() => {
    return () => {
      // Don't disconnect here — allow reconnection
    };
  }, []);

  // Sound: Your turn notification
  useEffect(() => {
    if (currentTurn !== prevTurnRef.current) {
      if (currentTurn === myColor) {
        soundManager.playTurnStart();
      }
      prevTurnRef.current = currentTurn;
    }
  }, [currentTurn, myColor]);

  // Sound: Dice rolled + special six feedback
  useEffect(() => {
    if (diceValue && diceValue !== prevDiceRef.current) {
      if (diceValue === 6) {
        soundManager.playRolledSix();
      }
      prevDiceRef.current = diceValue;
    }
  }, [diceValue]);

  // Sound: Game result
  useEffect(() => {
    if (showResult && !prevShowResultRef.current && gameResult) {
      if (gameResult.winner?.color === myColor) {
        soundManager.playGameWin();
      } else {
        soundManager.playGameLose();
      }
      prevShowResultRef.current = showResult;
    }
  }, [showResult, gameResult, myColor]);

  const handleRollDice = () => {
    if (!isMyTurn || diceRolled || isRolling) return;
    soundManager.playDiceRoll();
    setRolling(true);
    rollDice();
  };

  const handleMoveToken = (tokenIndex) => {
    if (!isMyTurn || !diceRolled) return;
    const validMove = possibleMoves.find((m) => m.tokenIndex === tokenIndex);
    if (!validMove) {
      soundManager.playInvalidMove();
      Alert.alert('Invalid Move', 'You cannot move this token');
      return;
    }

    // Play appropriate sound based on move type
    if (validMove.type === 'enter') {
      soundManager.playEnterBoard();
    } else if (validMove.type === 'home') {
      soundManager.playReachHome();
    } else {
      soundManager.playTokenMove();
    }

    moveToken(tokenIndex);
  };

  const handleExitGame = () => {
    Alert.alert('Leave Game', 'Are you sure you want to leave?', [
      { text: 'Stay', style: 'cancel' },
      {
        text: 'Leave',
        style: 'destructive',
        onPress: () => {
          disconnectSocket();
          resetGame();
          navigation.reset({ index: 0, routes: [{ name: 'Home' }] });
        },
      },
    ]);
  };

  const handleResultClose = () => {
    disconnectSocket();
    resetGame();
    navigation.reset({ index: 0, routes: [{ name: 'Home' }] });
  };

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={handleExitGame}>
          <Text style={styles.exitBtn}>✕</Text>
        </TouchableOpacity>
        <View style={styles.turnIndicator}>
          <View
            style={[
              styles.turnDot,
              { backgroundColor: COLOR_CODES[currentTurn] || '#555' },
            ]}
          />
          <Text style={styles.turnText}>
            {currentTurn === myColor ? 'Your Turn' : `${currentTurn}'s Turn`}
          </Text>
        </View>
        <View style={styles.myColorBadge}>
          <View
            style={[
              styles.colorDot,
              { backgroundColor: COLOR_CODES[myColor] || '#555' },
            ]}
          />
        </View>
      </View>

      {/* Game Message */}
      <View style={styles.messageBar}>
        <Text style={styles.messageText}>{gameMessage}</Text>
      </View>

      {/* Ludo Board */}
      <View style={styles.boardContainer}>
        <LudoBoard
          size={BOARD_SIZE}
          gameState={gameState}
          myColor={myColor}
          possibleMoves={possibleMoves}
          diceRolled={diceRolled}
          isMyTurn={isMyTurn}
          onMoveToken={handleMoveToken}
        />
      </View>

      {/* Dice & Controls */}
      <View style={styles.controlsContainer}>
        <View style={styles.playersRow}>
          {players.map((p) => (
            <View
              key={p.color}
              style={[
                styles.playerChip,
                currentTurn === p.color && styles.activePlayerChip,
                { borderColor: COLOR_CODES[p.color] },
              ]}>
              <View
                style={[
                  styles.chipDot,
                  { backgroundColor: COLOR_CODES[p.color] },
                ]}
              />
              <Text
                style={[
                  styles.chipName,
                  currentTurn === p.color && { color: '#fff' },
                ]}
                numberOfLines={1}>
                {p.userId === gameState?.players?.[myColor]?.userId
                  ? 'You'
                  : p.username}
              </Text>
            </View>
          ))}
        </View>

        <DiceView
          value={diceValue}
          isMyTurn={isMyTurn}
          diceRolled={diceRolled}
          isRolling={isRolling}
          onRoll={handleRollDice}
          color={myColor}
        />
      </View>

      {/* Game Result Modal */}
      {showResult && gameResult && (
        <View style={styles.resultOverlay}>
          <View style={styles.resultCard}>
            <Text style={styles.resultEmoji}>
              {gameResult.winner?.color === myColor ? '🏆' : '😢'}
            </Text>
            <Text style={styles.resultTitle}>
              {gameResult.winner?.color === myColor
                ? 'YOU WON!'
                : `${gameResult.winner?.color?.toUpperCase()} WINS!`}
            </Text>
            {gameResult.winnings > 0 && gameResult.winner?.color === myColor && (
              <Text style={styles.resultWinnings}>
                +{gameResult.winnings} coins 💰
              </Text>
            )}
            <Text style={styles.resultDuration}>
              Duration: {Math.floor(gameResult.duration / 60)}m{' '}
              {gameResult.duration % 60}s
            </Text>
            <View style={styles.resultOrder}>
              {gameResult.finishOrder?.map((color, index) => (
                <View key={color} style={styles.resultRow}>
                  <Text style={styles.resultPosition}>
                    {index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : '4th'}
                  </Text>
                  <View
                    style={[
                      styles.resultColorDot,
                      { backgroundColor: COLOR_CODES[color] },
                    ]}
                  />
                  <Text style={styles.resultName}>
                    {color.toUpperCase()}
                    {color === myColor ? ' (You)' : ''}
                  </Text>
                </View>
              ))}
            </View>
            <TouchableOpacity style={styles.resultButton} onPress={handleResultClose}>
              <Text style={styles.resultButtonText}>Back to Home</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0a0a1a',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 44,
    paddingBottom: 8,
  },
  exitBtn: {
    fontSize: 20,
    color: '#E53935',
    fontWeight: '700',
    padding: 8,
  },
  turnIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#141428',
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
  },
  turnDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: 8,
  },
  turnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#fff',
  },
  myColorBadge: {
    padding: 8,
  },
  colorDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 2,
    borderColor: '#fff',
  },
  messageBar: {
    paddingHorizontal: 20,
    paddingVertical: 6,
    alignItems: 'center',
  },
  messageText: {
    fontSize: 13,
    color: '#aaa',
    fontWeight: '500',
  },
  boardContainer: {
    alignItems: 'center',
    paddingHorizontal: 10,
  },
  controlsContainer: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  playersRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginBottom: 16,
    flexWrap: 'wrap',
  },
  playerChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    marginHorizontal: 4,
    marginVertical: 2,
    backgroundColor: '#141428',
  },
  activePlayerChip: {
    backgroundColor: '#1a1a45',
  },
  chipDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 6,
  },
  chipName: {
    fontSize: 12,
    fontWeight: '600',
    color: '#888',
    maxWidth: 60,
  },
  // Result overlay
  resultOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.85)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 100,
  },
  resultCard: {
    backgroundColor: '#141428',
    borderRadius: 28,
    padding: 32,
    alignItems: 'center',
    width: '85%',
    borderWidth: 1,
    borderColor: '#FFD700',
  },
  resultEmoji: {
    fontSize: 64,
    marginBottom: 12,
  },
  resultTitle: {
    fontSize: 28,
    fontWeight: '900',
    color: '#FFD700',
    marginBottom: 8,
    letterSpacing: 2,
  },
  resultWinnings: {
    fontSize: 18,
    fontWeight: '700',
    color: '#00B894',
    marginBottom: 8,
  },
  resultDuration: {
    fontSize: 14,
    color: '#888',
    marginBottom: 20,
  },
  resultOrder: {
    width: '100%',
    marginBottom: 24,
  },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#1e1e3a',
  },
  resultPosition: {
    fontSize: 20,
    width: 40,
  },
  resultColorDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    marginRight: 10,
  },
  resultName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#fff',
  },
  resultButton: {
    backgroundColor: '#6C5CE7',
    borderRadius: 16,
    paddingVertical: 14,
    paddingHorizontal: 40,
  },
  resultButtonText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#fff',
  },
});

export default GameScreen;
