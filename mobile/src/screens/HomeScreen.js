import React, { useState, useCallback } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  RefreshControl,
  Alert,
} from 'react-native';
import auth from '@react-native-firebase/auth';
import { userService, walletService } from '../services/api';
import useAuthStore from '../store/authStore';

const HomeScreen = ({ navigation }) => {
  const { user, profile, setProfile } = useAuthStore();
  const [balance, setBalance] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [stats, setStats] = useState(null);

  const fetchData = useCallback(async () => {
    try {
      const [profileRes, walletRes, statsRes] = await Promise.all([
        userService.getProfile(),
        walletService.getBalance(),
        userService.getStats(),
      ]);
      setProfile(profileRes.data);
      setBalance(walletRes.data.balance);
      setStats(statsRes.data);
    } catch (error) {
      console.error('Failed to fetch data:', error);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchData();
    }, [fetchData])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
  };

  const handleLogout = async () => {
    Alert.alert('Logout', 'Are you sure you want to logout?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Logout',
        style: 'destructive',
        onPress: async () => {
          await auth().signOut();
          useAuthStore.getState().logout();
        },
      },
    ]);
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
      }>
      {/* Header */}
      <View style={styles.header}>
        <View>
          <Text style={styles.greeting}>Hello,</Text>
          <Text style={styles.username}>
            {profile?.username || user?.displayName || 'Player'}
          </Text>
          <Text style={styles.emailText}>
            {profile?.email || user?.email || ''}
          </Text>
        </View>
        <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
          <Text style={styles.logoutText}>⬅ Logout</Text>
        </TouchableOpacity>
      </View>

      {/* Wallet Card */}
      <TouchableOpacity
        style={styles.walletCard}
        onPress={() => navigation.navigate('Wallet')}>
        <View>
          <Text style={styles.walletLabel}>💰 Wallet Balance</Text>
          <Text style={styles.walletBalance}>{balance.toLocaleString()} Coins</Text>
        </View>
        <Text style={styles.walletArrow}>→</Text>
      </TouchableOpacity>

      {/* Stats Row */}
      <View style={styles.statsRow}>
        <View style={styles.statCard}>
          <Text style={styles.statNumber}>{stats?.games_played || 0}</Text>
          <Text style={styles.statLabel}>Played</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statNumber}>{stats?.games_won || 0}</Text>
          <Text style={styles.statLabel}>Won</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statNumber}>{stats?.win_rate || 0}%</Text>
          <Text style={styles.statLabel}>Win Rate</Text>
        </View>
      </View>

      {/* Main Actions */}
      <Text style={styles.sectionTitle}>PLAY</Text>

      <TouchableOpacity
        style={[styles.actionCard, styles.playCard]}
        onPress={() => navigation.navigate('Lobby', { mode: 'create' })}>
        <Text style={styles.actionEmoji}>🎮</Text>
        <View style={styles.actionTextContainer}>
          <Text style={styles.actionTitle}>Create Room</Text>
          <Text style={styles.actionSubtitle}>
            Create a private room & invite friends
          </Text>
        </View>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.actionCard, styles.joinCard]}
        onPress={() => navigation.navigate('Lobby', { mode: 'join' })}>
        <Text style={styles.actionEmoji}>🚪</Text>
        <View style={styles.actionTextContainer}>
          <Text style={styles.actionTitle}>Join Room</Text>
          <Text style={styles.actionSubtitle}>Enter a room code to join a game</Text>
        </View>
      </TouchableOpacity>

      <TouchableOpacity
        style={[styles.actionCard, styles.matchCard]}
        onPress={() => navigation.navigate('Lobby', { mode: 'matchmake' })}>
        <Text style={styles.actionEmoji}>⚡</Text>
        <View style={styles.actionTextContainer}>
          <Text style={styles.actionTitle}>Quick Match</Text>
          <Text style={styles.actionSubtitle}>
            Auto-match with other players
          </Text>
        </View>
      </TouchableOpacity>

      {/* Menu */}
      <Text style={styles.sectionTitle}>MORE</Text>

      <View style={styles.menuRow}>
        <TouchableOpacity
          style={styles.menuCard}
          onPress={() => navigation.navigate('Profile')}>
          <Text style={styles.menuEmoji}>👤</Text>
          <Text style={styles.menuText}>Profile</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.menuCard}
          onPress={() => navigation.navigate('MatchHistory')}>
          <Text style={styles.menuEmoji}>📜</Text>
          <Text style={styles.menuText}>History</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.menuCard}
          onPress={() => navigation.navigate('Leaderboard')}>
          <Text style={styles.menuEmoji}>🏆</Text>
          <Text style={styles.menuText}>Leaders</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.menuCard}
          onPress={() => navigation.navigate('Wallet')}>
          <Text style={styles.menuEmoji}>💎</Text>
          <Text style={styles.menuText}>Wallet</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0a0a1a',
  },
  content: {
    padding: 20,
    paddingTop: 50,
    paddingBottom: 40,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  greeting: {
    fontSize: 16,
    color: '#888',
  },
  username: {
    fontSize: 28,
    fontWeight: '800',
    color: '#fff',
  },
  emailText: {
    fontSize: 14,
    color: '#A0A0B0',
    marginTop: 2,
  },
  logoutBtn: {
    backgroundColor: '#1a1a35',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
  },
  logoutText: {
    color: '#E53935',
    fontWeight: '600',
    fontSize: 13,
  },
  walletCard: {
    backgroundColor: '#1a1a45',
    borderRadius: 20,
    padding: 24,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#FFD700',
    shadowColor: '#FFD700',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 3,
  },
  walletLabel: {
    fontSize: 14,
    color: '#aaa',
    marginBottom: 6,
  },
  walletBalance: {
    fontSize: 28,
    fontWeight: '800',
    color: '#FFD700',
  },
  walletArrow: {
    fontSize: 24,
    color: '#FFD700',
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 28,
  },
  statCard: {
    flex: 1,
    backgroundColor: '#141428',
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    marginHorizontal: 4,
    borderWidth: 1,
    borderColor: '#1e1e3a',
  },
  statNumber: {
    fontSize: 24,
    fontWeight: '800',
    color: '#fff',
  },
  statLabel: {
    fontSize: 12,
    color: '#888',
    marginTop: 4,
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#666',
    letterSpacing: 3,
    marginBottom: 14,
  },
  actionCard: {
    borderRadius: 20,
    padding: 22,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
  playCard: {
    backgroundColor: '#1a2845',
    borderColor: '#1E88E5',
  },
  joinCard: {
    backgroundColor: '#1a3828',
    borderColor: '#43A047',
  },
  matchCard: {
    backgroundColor: '#3a2845',
    borderColor: '#8E24AA',
  },
  actionEmoji: {
    fontSize: 36,
    marginRight: 18,
  },
  actionTextContainer: {
    flex: 1,
  },
  actionTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#fff',
    marginBottom: 4,
  },
  actionSubtitle: {
    fontSize: 13,
    color: '#999',
  },
  menuRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  menuCard: {
    flex: 1,
    backgroundColor: '#141428',
    borderRadius: 16,
    padding: 18,
    alignItems: 'center',
    marginHorizontal: 4,
    borderWidth: 1,
    borderColor: '#1e1e3a',
  },
  menuEmoji: {
    fontSize: 28,
    marginBottom: 8,
  },
  menuText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#aaa',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
});

export default HomeScreen;
