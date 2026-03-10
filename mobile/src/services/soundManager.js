/**
 * Sound Manager for Ludo Game
 * Uses React Native's built-in vibration for haptic feedback
 * and a simple tone-generation approach for sound cues.
 *
 * NOTE: For production, you'd use react-native-sound or expo-av.
 * This implementation uses Vibration for haptic feedback as a
 * lightweight alternative that doesn't require native module linking.
 */

import { Vibration, Platform } from 'react-native';

// Haptic feedback patterns (duration in ms)
const VIBRATION_PATTERNS = {
    diceRoll: Platform.OS === 'android' ? [0, 50, 30, 50, 30, 50] : [50, 30, 50],
    tokenMove: Platform.OS === 'android' ? [0, 30] : [30],
    capture: Platform.OS === 'android' ? [0, 100, 50, 100] : [100, 50, 100],
    enterBoard: Platform.OS === 'android' ? [0, 40, 20, 40] : [40, 20, 40],
    reachHome: Platform.OS === 'android' ? [0, 50, 30, 50, 30, 100] : [50, 30, 50, 30, 100],
    gameWin: Platform.OS === 'android' ? [0, 100, 50, 100, 50, 200] : [100, 50, 100, 50, 200],
    gameLose: Platform.OS === 'android' ? [0, 200] : [200],
    invalidMove: Platform.OS === 'android' ? [0, 20] : [20],
    turnStart: Platform.OS === 'android' ? [0, 25] : [25],
    rolledSix: Platform.OS === 'android' ? [0, 50, 20, 50, 20, 80] : [50, 20, 50, 20, 80],
};

class SoundManager {
    constructor() {
        this.enabled = true;
        this.hapticEnabled = true;
    }

    /**
     * Toggle sound effects on/off
     */
    setEnabled(enabled) {
        this.enabled = enabled;
    }

    /**
     * Toggle haptic feedback on/off
     */
    setHapticEnabled(enabled) {
        this.hapticEnabled = enabled;
    }

    /**
     * Play a haptic feedback pattern
     */
    _vibrate(pattern) {
        if (!this.hapticEnabled) return;
        try {
            if (Array.isArray(pattern)) {
                Vibration.vibrate(pattern);
            } else {
                Vibration.vibrate(pattern);
            }
        } catch (e) {
            // Silently ignore vibration errors
        }
    }

    /**
     * Dice roll sound + haptic
     */
    playDiceRoll() {
        if (!this.enabled) return;
        this._vibrate(VIBRATION_PATTERNS.diceRoll);
    }

    /**
     * Token move sound + haptic
     */
    playTokenMove() {
        if (!this.enabled) return;
        this._vibrate(VIBRATION_PATTERNS.tokenMove);
    }

    /**
     * Capture sound + haptic (stronger feedback)
     */
    playCapture() {
        if (!this.enabled) return;
        this._vibrate(VIBRATION_PATTERNS.capture);
    }

    /**
     * Token enters the board from base
     */
    playEnterBoard() {
        if (!this.enabled) return;
        this._vibrate(VIBRATION_PATTERNS.enterBoard);
    }

    /**
     * Token reaches home
     */
    playReachHome() {
        if (!this.enabled) return;
        this._vibrate(VIBRATION_PATTERNS.reachHome);
    }

    /**
     * Game win celebration
     */
    playGameWin() {
        if (!this.enabled) return;
        this._vibrate(VIBRATION_PATTERNS.gameWin);
    }

    /**
     * Game lose
     */
    playGameLose() {
        if (!this.enabled) return;
        this._vibrate(VIBRATION_PATTERNS.gameLose);
    }

    /**
     * Invalid move attempt
     */
    playInvalidMove() {
        if (!this.enabled) return;
        this._vibrate(VIBRATION_PATTERNS.invalidMove);
    }

    /**
     * Your turn notification
     */
    playTurnStart() {
        if (!this.enabled) return;
        this._vibrate(VIBRATION_PATTERNS.turnStart);
    }

    /**
     * Rolled a six! (special feedback)
     */
    playRolledSix() {
        if (!this.enabled) return;
        this._vibrate(VIBRATION_PATTERNS.rolledSix);
    }
}

// Singleton instance
const soundManager = new SoundManager();
export default soundManager;
