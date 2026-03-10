import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  ActivityIndicator,
} from 'react-native';
import { userService } from '../services/api';
import { COLOR_CODES } from '../config/boardConstants';

const MatchHistoryScreen = ({ navigation }) => {
  const [matches, setMatches] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchHistory();
  }, []);

  const fetchHistory = async () => {
    try {
      const res = await userService.getMatchHistory(30, 0);
      setMatches(res.data || []);
    } catch (error) {
      console.error('Failed to fetch match history:', error);
    } finally {
      setLoading(false);
    }
  };

  const renderMatch = ({ item }) => {
    const isWinner = item.position === 1;
    const duration = item.duration_seconds
      ? `${Math.floor(item.duration_seconds / 60)}m ${item.duration_seconds % 60}s`
      : '—';
    const date = item.finished_at
      ? new Date(item.finished_at).toLocaleDateString()
      : '—';

    return (
      <View style={[styles.matchCard, isWinner && styles.winCard]}>
        <View style={styles.matchLeft}>
          <Text style={styles.matchResult}>
            {isWinner ? '🏆 WIN' : `#${item.position}`}
          </Text>
          <View style={styles.colorRow}>
            <View
              style={[
                styles.colorDot,
                { backgroundColor: COLOR_CODES[item.color] || '#555' },
              ]}
            />
            <Text style={styles.colorText}>
              {item.color?.toUpperCase()}
            </Text>
          </View>
        </View>
        <View style={styles.matchRight}>
          <Text style={styles.matchDate}>{date}</Text>
          <Text style={styles.matchDuration}>{duration}</Text>
          <Text style={styles.matchTokens}>
            🏠 {item.tokens_home}/4 tokens home
          </Text>
        </View>
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()}>
          <Text style={styles.backBtn}>← Back</Text>
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Match History</Text>
        <View style={{ width: 60 }} />
      </View>

      {loading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6C5CE7" />
        </View>
      ) : (
        <FlatList
          data={matches}
          renderItem={renderMatch}
          keyExtractor={(item) => item.id?.toString()}
          contentContainerStyle={styles.list}
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Text style={styles.emptyEmoji}>🎮</Text>
              <Text style={styles.emptyText}>No matches yet</Text>
              <Text style={styles.emptySubtext}>
                Play your first game to see history here
              </Text>
            </View>
          }
        />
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
    paddingBottom: 16,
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
  list: {
    paddingHorizontal: 20,
    paddingBottom: 40,
  },
  matchCard: {
    backgroundColor: '#141428',
    borderRadius: 16,
    padding: 18,
    marginBottom: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#1e1e3a',
  },
  winCard: {
    borderColor: '#FFD700',
    backgroundColor: '#1a1a30',
  },
  matchLeft: {
    justifyContent: 'center',
  },
  matchResult: {
    fontSize: 18,
    fontWeight: '800',
    color: '#fff',
    marginBottom: 6,
  },
  colorRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  colorDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    marginRight: 6,
  },
  colorText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#aaa',
    letterSpacing: 1,
  },
  matchRight: {
    alignItems: 'flex-end',
  },
  matchDate: {
    fontSize: 13,
    color: '#888',
    marginBottom: 4,
  },
  matchDuration: {
    fontSize: 13,
    color: '#666',
    marginBottom: 4,
  },
  matchTokens: {
    fontSize: 12,
    color: '#555',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyContainer: {
    alignItems: 'center',
    marginTop: 80,
  },
  emptyEmoji: {
    fontSize: 48,
    marginBottom: 16,
  },
  emptyText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#fff',
    marginBottom: 6,
  },
  emptySubtext: {
    fontSize: 14,
    color: '#666',
  },
});

export default MatchHistoryScreen;
