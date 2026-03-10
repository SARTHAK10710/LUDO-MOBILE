import React, { useEffect, useRef } from 'react';
import { View, TouchableOpacity, StyleSheet, Text, Animated } from 'react-native';
import { COLOR_CODES } from '../config/boardConstants';

const DICE_FACES = {
  1: ['     ', '  ●  ', '     '],
  2: ['●    ', '     ', '    ●'],
  3: ['●    ', '  ●  ', '    ●'],
  4: ['●   ●', '     ', '●   ●'],
  5: ['●   ●', '  ●  ', '●   ●'],
  6: ['●   ●', '●   ●', '●   ●'],
};

const DiceView = ({ value, isMyTurn, diceRolled, isRolling, onRoll, color }) => {
  const shakeAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (isRolling) {
      // Shake animation
      Animated.sequence([
        Animated.timing(shakeAnim, {
          toValue: 1,
          duration: 100,
          useNativeDriver: true,
        }),
        Animated.timing(shakeAnim, {
          toValue: -1,
          duration: 100,
          useNativeDriver: true,
        }),
        Animated.timing(shakeAnim, {
          toValue: 1,
          duration: 100,
          useNativeDriver: true,
        }),
        Animated.timing(shakeAnim, {
          toValue: 0,
          duration: 100,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [isRolling]);

  useEffect(() => {
    if (value) {
      // Pop animation when dice value appears
      Animated.sequence([
        Animated.timing(scaleAnim, {
          toValue: 1.3,
          duration: 150,
          useNativeDriver: true,
        }),
        Animated.timing(scaleAnim, {
          toValue: 1,
          duration: 150,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [value]);

  const rotation = shakeAnim.interpolate({
    inputRange: [-1, 0, 1],
    outputRange: ['-15deg', '0deg', '15deg'],
  });

  const canRoll = isMyTurn && !diceRolled && !isRolling;

  const renderDiceDots = (val) => {
    if (!val || val < 1 || val > 6) return null;

    const dotPositions = {
      1: [[1, 1]],
      2: [[0, 0], [2, 2]],
      3: [[0, 0], [1, 1], [2, 2]],
      4: [[0, 0], [0, 2], [2, 0], [2, 2]],
      5: [[0, 0], [0, 2], [1, 1], [2, 0], [2, 2]],
      6: [[0, 0], [0, 2], [1, 0], [1, 2], [2, 0], [2, 2]],
    };

    return dotPositions[val].map(([row, col], idx) => (
      <View
        key={idx}
        style={[
          styles.dot,
          {
            top: 4 + row * 16,
            left: 4 + col * 16,
          },
        ]}
      />
    ));
  };

  return (
    <View style={styles.container}>
      <TouchableOpacity
        onPress={canRoll ? onRoll : undefined}
        activeOpacity={canRoll ? 0.7 : 1}
        style={styles.diceButton}>
        <Animated.View
          style={[
            styles.dice,
            canRoll && styles.diceActive,
            {
              transform: [
                { rotate: rotation },
                { scale: scaleAnim },
              ],
              borderColor: canRoll
                ? COLOR_CODES[color] || '#6C5CE7'
                : '#333',
            },
          ]}>
          {value ? (
            <View style={styles.diceDotsContainer}>
              {renderDiceDots(value)}
            </View>
          ) : (
            <Text style={styles.diceQuestion}>?</Text>
          )}
        </Animated.View>

        <Text style={[styles.rollText, canRoll && styles.rollTextActive]}>
          {isRolling
            ? 'Rolling...'
            : canRoll
            ? 'TAP TO ROLL'
            : diceRolled && value
            ? `Rolled ${value}`
            : 'Wait...'}
        </Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 10,
  },
  diceButton: {
    alignItems: 'center',
  },
  dice: {
    width: 64,
    height: 64,
    borderRadius: 14,
    backgroundColor: '#fff',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 8,
  },
  diceActive: {
    shadowColor: '#6C5CE7',
    shadowOpacity: 0.5,
  },
  diceDotsContainer: {
    width: 52,
    height: 52,
    position: 'relative',
  },
  dot: {
    position: 'absolute',
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#1a1a2e',
  },
  diceQuestion: {
    fontSize: 28,
    fontWeight: '800',
    color: '#ccc',
  },
  rollText: {
    marginTop: 8,
    fontSize: 12,
    fontWeight: '700',
    color: '#555',
    letterSpacing: 2,
    textTransform: 'uppercase',
  },
  rollTextActive: {
    color: '#FFD700',
  },
});

export default DiceView;
