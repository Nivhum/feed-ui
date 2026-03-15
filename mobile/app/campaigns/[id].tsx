import { useLocalSearchParams } from 'expo-router';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import api from '../../lib/api';

export default function CampaignDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();

  const { data: campaign, isLoading } = useQuery({
    queryKey: ['campaign', id],
    queryFn: async () => {
      const res = await api.get(`/campaigns/${id}`);
      return res.data.data;
    },
  });

  const { data: stats } = useQuery({
    queryKey: ['stats', id],
    queryFn: async () => {
      const res = await api.get(`/stats/campaign/${id}`);
      return res.data.data;
    },
  });

  if (isLoading) {
    return (
      <View style={styles.center}>
        <Text>Loading...</Text>
      </View>
    );
  }

  if (!campaign) {
    return (
      <View style={styles.center}>
        <Text style={styles.error}>Campaign not found</Text>
      </View>
    );
  }

  return (
    <ScrollView style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>{campaign.name}</Text>
        <Text style={styles.status}>{campaign.status}</Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Budget</Text>
        <View style={styles.statsRow}>
          <View style={styles.stat}>
            <Text style={styles.statLabel}>Total</Text>
            <Text style={styles.statValue}>${Number(campaign.totalBudget).toFixed(2)}</Text>
          </View>
          <View style={styles.stat}>
            <Text style={styles.statLabel}>Spent</Text>
            <Text style={styles.statValue}>${Number(campaign.spentBudget).toFixed(2)}</Text>
          </View>
          <View style={styles.stat}>
            <Text style={styles.statLabel}>Remaining</Text>
            <Text style={styles.statValue}>
              ${(Number(campaign.totalBudget) - Number(campaign.spentBudget)).toFixed(2)}
            </Text>
          </View>
        </View>
      </View>

      {stats && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Performance</Text>
          <View style={styles.statsRow}>
            <View style={styles.stat}>
              <Text style={styles.statLabel}>Plays</Text>
              <Text style={styles.statValue}>{stats.totals?.plays || 0}</Text>
            </View>
            <View style={styles.stat}>
              <Text style={styles.statLabel}>Impressions</Text>
              <Text style={styles.statValue}>{stats.totals?.impressions || 0}</Text>
            </View>
            <View style={styles.stat}>
              <Text style={styles.statLabel}>Clicks</Text>
              <Text style={styles.statValue}>{stats.totals?.clicks || 0}</Text>
            </View>
          </View>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    backgroundColor: '#fff',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e5e5',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  status: {
    fontSize: 14,
    color: '#666',
  },
  section: {
    backgroundColor: '#fff',
    marginTop: 8,
    padding: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 16,
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  stat: {
    alignItems: 'center',
  },
  statLabel: {
    fontSize: 14,
    color: '#666',
    marginBottom: 4,
  },
  statValue: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  error: {
    color: '#ef4444',
    fontSize: 16,
  },
});

