import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { lobbyService } from '../services/api';
import { connectSocket, joinGame, getSocket } from '../services/socketService';
import useGameStore from '../store/gameStore';
import { COLOR_CODES } from '../config/boardConstants';

const WaitingRoomScreen = ({ navigation, route }) => {
  const { roomId, roomCode } = route.params;
  const [roomDetails, setRoomDetails] = useState(null);
  const [loading, setLoading] = useState(true);
  const { gameState } = useGameStore();

  // Load room details once on mount, and setup socket-based real-time updates
  useEffect(() => {
    loadRoom();
    connectSocket();
    joinGame(roomId);

    // Listen to socket events for real-time player updates instead of HTTP polling
    const socket = getSocket();

    const handlePlayerJoined = (data) => {
      console.log('WaitingRoom: Player joined via socket', data);
      // Refresh room details when a new player joins
      loadRoom();
    };

    const handlePlayerLeft = (data) => {
      console.log('WaitingRoom: Player left via socket', data);
      loadRoom();
    };

    if (socket) {
      socket.on('game:player-joined', handlePlayerJoined);
      socket.on('room:player-joined', handlePlayerJoined);
      socket.on('room:player-left', handlePlayerLeft);
    }

    // Fallback: poll every 10s in case socket events are missed
    const fallbackInterval = setInterval(loadRoom, 10000);

    return () => {
      clearInterval(fallbackInterval);
      if (socket) {
        socket.off('game:player-joined', handlePlayerJoined);
        socket.off('room:player-joined', handlePlayerJoined);
        socket.off('room:player-left', handlePlayerLeft);
      }
    };
  }, [roomId]);

  // Navigate to game when it starts
  useEffect(() => {
    if (gameState && gameState.status === 'playing') {
      navigation.replace('Game', { roomId, roomCode });
    }
  }, [gameState]);

  const loadRoom = useCallback(async () => {
    try {
      const res = await lobbyService.getRoomDetails(roomId);
      setRoomDetails(res.data);
    } catch (error) {
      console.error('Failed to load room:', error);
    } finally {
      setLoading(false);
    }
  }, [roomId]);

  const handleLeave = async () => {
    try {
      await lobbyService.leaveRoom(roomId);
      useGameStore.getState().resetGame();
      navigation.goBack();
    } catch (error) {
      console.error('Failed to leave room:', error);
      navigation.goBack();
    }
  };

  const players = roomDetails?.players || [];
  const maxPlayers = roomDetails?.max_players || 4;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={handleLeave}>
          <Text style={styles.backBtn}>← Leave</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Waiting Room</Text>
        <View style={{ width: 60 }} />
      </View>

      {/* Room Code Display */}
      <View style={styles.codeContainer}>
        <Text style={styles.codeLabel}>ROOM CODE</Text>
        <Text style={styles.codeText}>{roomCode}</Text>
        <Text style={styles.codeHint}>Share this code with friends</Text>
      </View>

      {/* Players */}
      <View style={styles.playersContainer}>
        <Text style={styles.playersTitle}>
          Players ({players.length}/{maxPlayers})
        </Text>

        <View style={styles.playerSlots}>
          {[0, 1, 2, 3].map((index) => {
            const player = players[index];
            const color = ['red', 'green', 'yellow', 'blue'][index];

            return (
              <View
                key={index}
                style={[
                  styles.playerSlot,
                  player
                    ? { borderColor: COLOR_CODES[player.color] }
                    : { borderColor: '#2a2a50' },
                ]}>
                {player ? (
                  <>
                    <View
                      style={[
                        styles.playerAvatar,
                        { backgroundColor: COLOR_CODES[player.color] },
                      ]}>
                      <Text style={styles.avatarText}>
                        {player.username?.[0]?.toUpperCase() || '?'}
                      </Text>
                    </View>
                    <Text style={styles.playerName}>{player.username}</Text>
                    <Text
                      style={[
                        styles.playerColor,
                        { color: COLOR_CODES[player.color] },
                      ]}>
                      {player.color?.toUpperCase()}
                    </Text>
                    <Text style={styles.playerWins}>
                      🏆 {player.games_won || 0}
                    </Text>
                  </>
                ) : (
                  <>
                    <View style={styles.emptySlot}>
                      <Text style={styles.emptySlotText}>?</Text>
                    </View>
                    <Text style={styles.waitingText}>Waiting...</Text>
                    <Text style={[styles.playerColor, { color: COLOR_CODES[color] }]}>
                      {color.toUpperCase()}
                    </Text>
                  </>
                )}
              </View>
            );
          })}
        </View>
      </View>

      {/* Status */}
      <View style={styles.statusContainer}>
        {players.length < 2 ? (
          <>
            <ActivityIndicator color="#6C5CE7" size="large" />
            <Text style={styles.statusText}>
              Waiting for at least 2 players to join...
            </Text>
          </>
        ) : players.length < maxPlayers ? (
          <>
            <ActivityIndicator color="#00B894" size="large" />
            <Text style={styles.statusText}>
              Waiting for more players... Game can start with {players.length}{' '}
              players
            </Text>
          </>
        ) : (
          <>
            <ActivityIndicator color="#FFD700" size="large" />
            <Text style={styles.statusText}>
              All players joined! Starting game...
            </Text>
          </>
        )}
      </View>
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
    paddingHorizontal: 20,
    paddingTop: 50,
    paddingBottom: 16,
  },
  backBtn: {
    fontSize: 16,
    color: '#E53935',
    fontWeight: '600',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#fff',
  },
  codeContainer: {
    alignItems: 'center',
    paddingVertical: 24,
    marginHorizontal: 20,
    backgroundColor: '#141428',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#FFD700',
  },
  codeLabel: {
    fontSize: 12,
    color: '#888',
    fontWeight: '600',
    letterSpacing: 3,
  },
  codeText: {
    fontSize: 40,
    fontWeight: '900',
    color: '#FFD700',
    letterSpacing: 10,
    marginVertical: 8,
  },
  codeHint: {
    fontSize: 13,
    color: '#666',
  },
  playersContainer: {
    paddingHorizontal: 20,
    marginTop: 24,
  },
  playersTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#aaa',
    letterSpacing: 2,
    textTransform: 'uppercase',
    marginBottom: 16,
  },
  playerSlots: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  playerSlot: {
    width: '48%',
    backgroundColor: '#141428',
    borderRadius: 18,
    padding: 18,
    alignItems: 'center',
    marginBottom: 12,
    borderWidth: 2,
  },
  playerAvatar: {
    width: 50,
    height: 50,
    borderRadius: 25,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  avatarText: {
    fontSize: 22,
    fontWeight: '800',
    color: '#fff',
  },
  playerName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#fff',
    marginBottom: 4,
  },
  playerColor: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 2,
    marginBottom: 4,
  },
  playerWins: {
    fontSize: 13,
    color: '#aaa',
  },
  emptySlot: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#1a1a35',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
    borderWidth: 2,
    borderColor: '#2a2a50',
    borderStyle: 'dashed',
  },
  emptySlotText: {
    fontSize: 22,
    color: '#444',
    fontWeight: '700',
  },
  waitingText: {
    fontSize: 14,
    color: '#555',
    marginBottom: 4,
  },
  statusContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  statusText: {
    fontSize: 15,
    color: '#999',
    textAlign: 'center',
    marginTop: 16,
    lineHeight: 22,
  },
});

export default WaitingRoomScreen;
