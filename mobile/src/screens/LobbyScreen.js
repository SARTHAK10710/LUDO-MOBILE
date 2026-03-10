import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { lobbyService } from '../services/api';
import { connectSocket, setMatchmakeCallback } from '../services/socketService';
import useGameStore from '../store/gameStore';

const LobbyScreen = ({ navigation, route }) => {
  const { mode } = route.params || { mode: 'create' };
  const [roomCode, setRoomCode] = useState('');
  const [rooms, setRooms] = useState([]);
  const [loading, setLoading] = useState(false);
  const { setRoom } = useGameStore();

  useEffect(() => {
    if (mode === 'join') {
      fetchRooms();
    }
  }, [mode]);

  const fetchRooms = async () => {
    try {
      const res = await lobbyService.listRooms();
      setRooms(res.data || []);
    } catch (error) {
      console.error('Failed to fetch rooms:', error);
    }
  };

  const handleCreateRoom = async () => {
    try {
      setLoading(true);
      const res = await lobbyService.createRoom(100); // Set 100 coin entry fee
      const { id, roomCode: code } = res.data;
      setRoom(id, code);
      navigation.navigate('WaitingRoom', { roomId: id, roomCode: code });
    } catch (error) {
      Alert.alert('Error', error.message || 'Failed to create room');
    } finally {
      setLoading(false);
    }
  };

  const handleJoinRoom = async () => {
    if (!roomCode.trim()) {
      Alert.alert('Error', 'Please enter a room code');
      return;
    }
    try {
      setLoading(true);
      const res = await lobbyService.joinRoom(roomCode.trim().toUpperCase());
      const { roomId } = res.data;
      setRoom(roomId, roomCode.trim().toUpperCase());
      navigation.navigate('WaitingRoom', {
        roomId,
        roomCode: roomCode.trim().toUpperCase(),
      });
    } catch (error) {
      Alert.alert('Error', error.message || 'Failed to join room');
    } finally {
      setLoading(false);
    }
  };

  const [matchmakingActive, setMatchmakingActive] = useState(false);
  const matchmakeIntervalRef = React.useRef(null);

  // Cleanup matchmaking polling on unmount
  useEffect(() => {
    return () => {
      if (matchmakeIntervalRef.current) {
        clearInterval(matchmakeIntervalRef.current);
      }
      setMatchmakeCallback(null);
    };
  }, []);

  const handleMatchFound = (data) => {
    // Match found via Socket.IO
    if (matchmakeIntervalRef.current) {
      clearInterval(matchmakeIntervalRef.current);
      matchmakeIntervalRef.current = null;
    }
    setMatchmakingActive(false);
    setMatchmakeCallback(null);
    setRoom(data.roomId, data.roomCode);
    navigation.navigate('WaitingRoom', {
      roomId: data.roomId,
      roomCode: data.roomCode,
    });
  };

  const handleMatchmake = async () => {
    try {
      setLoading(true);

      // Connect socket and register matchmaking callback for real-time notification
      connectSocket();
      setMatchmakeCallback(handleMatchFound);

      const res = await lobbyService.matchmake();
      if (res.data.roomId) {
        // Match found immediately
        setMatchmakeCallback(null);
        setRoom(res.data.roomId, res.data.roomCode);
        navigation.navigate('WaitingRoom', {
          roomId: res.data.roomId,
          roomCode: res.data.roomCode,
        });
      } else {
        // In queue — socket will notify us, but also keep fallback polling
        setMatchmakingActive(true);
        matchmakeIntervalRef.current = setInterval(async () => {
          try {
            const pollRes = await lobbyService.matchmake();
            if (pollRes.data.roomId) {
              // Match found via polling fallback
              clearInterval(matchmakeIntervalRef.current);
              matchmakeIntervalRef.current = null;
              setMatchmakingActive(false);
              setMatchmakeCallback(null);
              setRoom(pollRes.data.roomId, pollRes.data.roomCode);
              navigation.navigate('WaitingRoom', {
                roomId: pollRes.data.roomId,
                roomCode: pollRes.data.roomCode,
              });
            }
          } catch (pollErr) {
            console.error('Matchmaking poll error:', pollErr);
          }
        }, 5000); // Reduced polling frequency since socket is primary
      }
    } catch (error) {
      Alert.alert('Error', error.message || 'Matchmaking failed');
    } finally {
      setLoading(false);
    }
  };

  const handleCancelMatchmake = () => {
    if (matchmakeIntervalRef.current) {
      clearInterval(matchmakeIntervalRef.current);
      matchmakeIntervalRef.current = null;
    }
    setMatchmakingActive(false);
    setMatchmakeCallback(null);
  };

  const handleJoinListed = async (code) => {
    try {
      setLoading(true);
      const res = await lobbyService.joinRoom(code);
      const { roomId } = res.data;
      setRoom(roomId, code);
      navigation.navigate('WaitingRoom', { roomId, roomCode: code });
    } catch (error) {
      Alert.alert('Error', error.message || 'Failed to join room');
    } finally {
      setLoading(false);
    }
  };

  const renderRoomItem = ({ item }) => (
    <TouchableOpacity
      style={styles.roomItem}
      onPress={() => handleJoinListed(item.room_code)}>
      <View>
        <Text style={styles.roomCode}>{item.room_code}</Text>
        <Text style={styles.roomHost}>Host: {item.host_name}</Text>
      </View>
      <View style={styles.roomRight}>
        <Text style={styles.roomPlayers}>
          {item.player_count}/{item.max_players}
        </Text>
        <Text style={styles.roomPlayersLabel}>players</Text>
      </View>
    </TouchableOpacity>
  );

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={styles.backBtn}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>
          {mode === 'create'
            ? 'Create Room'
            : mode === 'matchmake'
              ? 'Quick Match'
              : 'Join Room'}
        </Text>
        <View style={{ width: 60 }} />
      </View>

      {/* Create Mode */}
      {mode === 'create' && (
        <View style={styles.centerContent}>
          <Text style={styles.emoji}>🎮</Text>
          <Text style={styles.infoText}>
            Create a private room and share the code with your friends
          </Text>
          <TouchableOpacity
            style={[styles.primaryButton, loading && styles.disabledButton]}
            onPress={handleCreateRoom}
            disabled={loading}>
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.primaryButtonText}>Create Room</Text>
            )}
          </TouchableOpacity>
        </View>
      )}

      {/* Join Mode */}
      {mode === 'join' && (
        <View style={styles.joinContent}>
          <View style={styles.codeInputSection}>
            <Text style={styles.label}>Enter Room Code</Text>
            <TextInput
              style={styles.codeInput}
              placeholder="e.g. ABC123"
              placeholderTextColor="#666"
              value={roomCode}
              onChangeText={setRoomCode}
              autoCapitalize="characters"
              maxLength={6}
            />
            <TouchableOpacity
              style={[styles.primaryButton, loading && styles.disabledButton]}
              onPress={handleJoinRoom}
              disabled={loading}>
              {loading ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.primaryButtonText}>Join Room</Text>
              )}
            </TouchableOpacity>
          </View>

          <Text style={styles.divider}>— OR PICK A ROOM —</Text>

          <FlatList
            data={rooms}
            renderItem={renderRoomItem}
            keyExtractor={(item) => item.id}
            style={styles.roomList}
            ListEmptyComponent={
              <Text style={styles.emptyText}>No rooms available</Text>
            }
            refreshing={loading}
            onRefresh={fetchRooms}
          />
        </View>
      )}

      {/* Matchmake Mode */}
      {mode === 'matchmake' && (
        <View style={styles.centerContent}>
          <Text style={styles.emoji}>⚡</Text>
          {matchmakingActive ? (
            <>
              <ActivityIndicator color="#8E24AA" size="large" style={{ marginBottom: 16 }} />
              <Text style={styles.infoText}>
                Searching for players...{'\n'}Please wait while we find a match
              </Text>
              <TouchableOpacity
                style={[styles.matchButton, { backgroundColor: '#E53935' }]}
                onPress={handleCancelMatchmake}>
                <Text style={styles.primaryButtonText}>Cancel</Text>
              </TouchableOpacity>
            </>
          ) : (
            <>
              <Text style={styles.infoText}>
                Quick match will automatically pair you with other players
              </Text>
              <TouchableOpacity
                style={[styles.matchButton, loading && styles.disabledButton]}
                onPress={handleMatchmake}
                disabled={loading}>
                {loading ? (
                  <ActivityIndicator color="#fff" />
                ) : (
                  <Text style={styles.primaryButtonText}>Find Match</Text>
                )}
              </TouchableOpacity>
            </>
          )}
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
    paddingHorizontal: 20,
    paddingTop: 50,
    paddingBottom: 20,
  },
  backBtn: {
    fontSize: 16,
    color: '#6C5CE7',
    fontWeight: '600',
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#fff',
  },
  centerContent: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  emoji: {
    fontSize: 72,
    marginBottom: 24,
  },
  infoText: {
    fontSize: 16,
    color: '#999',
    textAlign: 'center',
    lineHeight: 24,
    marginBottom: 32,
  },
  primaryButton: {
    backgroundColor: '#6C5CE7',
    borderRadius: 16,
    paddingVertical: 18,
    paddingHorizontal: 50,
    shadowColor: '#6C5CE7',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  matchButton: {
    backgroundColor: '#8E24AA',
    borderRadius: 16,
    paddingVertical: 18,
    paddingHorizontal: 50,
    shadowColor: '#8E24AA',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 5,
  },
  disabledButton: {
    opacity: 0.6,
  },
  primaryButtonText: {
    fontSize: 17,
    fontWeight: '700',
    color: '#fff',
    letterSpacing: 1,
  },
  joinContent: {
    flex: 1,
    paddingHorizontal: 20,
  },
  codeInputSection: {
    marginBottom: 20,
  },
  label: {
    fontSize: 13,
    color: '#aaa',
    fontWeight: '600',
    textTransform: 'uppercase',
    letterSpacing: 1,
    marginBottom: 10,
  },
  codeInput: {
    backgroundColor: '#141428',
    borderRadius: 16,
    paddingHorizontal: 20,
    paddingVertical: 16,
    fontSize: 22,
    color: '#FFD700',
    textAlign: 'center',
    fontWeight: '800',
    letterSpacing: 8,
    borderWidth: 1,
    borderColor: '#2a2a50',
    marginBottom: 16,
  },
  divider: {
    textAlign: 'center',
    color: '#555',
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 2,
    marginVertical: 16,
  },
  roomList: {
    flex: 1,
  },
  roomItem: {
    backgroundColor: '#141428',
    borderRadius: 16,
    padding: 18,
    marginBottom: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#1e1e3a',
  },
  roomCode: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFD700',
    letterSpacing: 3,
  },
  roomHost: {
    fontSize: 13,
    color: '#888',
    marginTop: 4,
  },
  roomRight: {
    alignItems: 'center',
  },
  roomPlayers: {
    fontSize: 20,
    fontWeight: '800',
    color: '#fff',
  },
  roomPlayersLabel: {
    fontSize: 11,
    color: '#666',
  },
  emptyText: {
    textAlign: 'center',
    color: '#666',
    fontSize: 14,
    marginTop: 40,
  },
});

export default LobbyScreen;
