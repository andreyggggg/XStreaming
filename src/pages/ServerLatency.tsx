import React from 'react';
import {
  ScrollView,
  StyleSheet,
  View,
  TouchableOpacity,
} from 'react-native';
import {Button, Card, Chip, ProgressBar, Text, useTheme} from 'react-native-paper';
import {useTranslation} from 'react-i18next';
import {
  AZURE_XCLOUD_REGIONS,
  AzureRegionLatencyResult,
  measureAllAzureRegions,
  rankAzureRegions,
} from '../utils/azureLatency';

type ContinentFilter = 'ALL' | 'EU' | 'US' | 'APAC' | 'LATAM';

function pingColor(ms: number | null): string {
  if (ms === null) return '#888888';
  if (ms <= 45) return '#2ed573';
  if (ms <= 85) return '#ffa502';
  return '#ff4757';
}

function ServerLatencyScreen() {
  const {t} = useTranslation();
  const theme = useTheme();
  const [running, setRunning] = React.useState(false);
  const [progress, setProgress] = React.useState(0);
  const [completedCount, setCompletedCount] = React.useState(0);
  const [filter, setFilter] = React.useState<ContinentFilter>('ALL');
  const [results, setResults] = React.useState<AzureRegionLatencyResult[]>([]);
  const abortRef = React.useRef<{aborted: boolean}>({aborted: false});

  const startTest = React.useCallback(async () => {
    abortRef.current.aborted = true;
    const token = {aborted: false};
    abortRef.current = token;
    setRunning(true);
    setProgress(0);
    setCompletedCount(0);
    setResults([]);

    const partial: AzureRegionLatencyResult[] = [];
    const finalResults = await measureAllAzureRegions({
      regions: AZURE_XCLOUD_REGIONS,
      concurrency: 4,
      probes: 3,
      timeoutMs: 3500,
      signal: token,
      onProgress: (done, total, latest) => {
        if (token.aborted) return;
        partial.push(latest);
        setCompletedCount(done);
        setProgress(total > 0 ? done / total : 0);
        setResults(rankAzureRegions(partial));
      },
    });
    if (!token.aborted) {
      setResults(finalResults);
      setRunning(false);
      setProgress(1);
    }
  }, []);

  React.useEffect(() => {
    startTest();
    return () => {
      abortRef.current.aborted = true;
    };
  }, [startTest]);

  const filtered = React.useMemo(() => {
    if (filter === 'ALL') return results;
    return results.filter(r => r.region.continent === filter);
  }, [results, filter]);

  const fastest = results.find(r => r.ok && r.medianMs !== null);

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Card style={styles.summaryCard}>
        <Card.Content>
          <Text variant="titleMedium" style={styles.title}>
            {t('AzureLatencyTitle')}
          </Text>
          <Text variant="bodySmall" style={styles.subtitle}>
            {t('AzureLatencyDesc')}
          </Text>

          {fastest ? (
            <View style={styles.fastestBox}>
              <Text style={styles.fastestLabel}>{t('FastestServer')}:</Text>
              <Text style={[styles.fastestValue, {color: pingColor(fastest.medianMs)}]}>
                {fastest.region.name} — {fastest.medianMs} ms (±{fastest.jitterMs} ms)
              </Text>
            </View>
          ) : null}

          <View style={styles.actionsRow}>
            <Button
              mode="contained"
              onPress={startTest}
              loading={running}
              disabled={running}
              style={styles.testBtn}>
              {running
                ? `${t('Testing')} (${completedCount}/${AZURE_XCLOUD_REGIONS.length})`
                : t('RetestServers')}
            </Button>
          </View>

          {running ? (
            <ProgressBar
              progress={progress}
              color={theme.colors.primary}
              style={styles.progress}
            />
          ) : null}
        </Card.Content>
      </Card>

      <View style={styles.filterRow}>
        {(['ALL', 'EU', 'US', 'APAC', 'LATAM'] as ContinentFilter[]).map(c => (
          <Chip
            key={c}
            selected={filter === c}
            onPress={() => setFilter(c)}
            style={styles.chip}
            compact>
            {c}
          </Chip>
        ))}
      </View>

      {filtered.map((item, idx) => (
        <TouchableOpacity key={item.region.id} activeOpacity={0.85}>
          <Card style={styles.rowCard}>
            <Card.Content style={styles.rowContent}>
              <View style={styles.rowLeft}>
                <Text variant="titleSmall" style={styles.regionName}>
                  {idx + 1}. {item.region.name}
                </Text>
                <Text variant="bodySmall" style={styles.regionMeta}>
                  {item.region.continent} · {item.region.xcloudRegionName}
                  {item.samples.length > 0
                    ? ` · [${item.samples.join(', ')} ms]`
                    : ''}
                </Text>
              </View>
              <View style={styles.rowRight}>
                <Text
                  style={[
                    styles.pingText,
                    {color: pingColor(item.medianMs)},
                  ]}>
                  {item.ok && item.medianMs !== null
                    ? `${item.medianMs} ms`
                    : item.error || 'ERR'}
                </Text>
                {item.ok && item.jitterMs !== null ? (
                  <Text style={styles.jitterText}>±{item.jitterMs} ms</Text>
                ) : null}
              </View>
            </Card.Content>
          </Card>
        </TouchableOpacity>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    padding: 12,
    paddingBottom: 28,
  },
  summaryCard: {
    marginBottom: 10,
  },
  title: {
    fontWeight: '700',
  },
  subtitle: {
    opacity: 0.78,
    marginTop: 4,
  },
  fastestBox: {
    marginTop: 10,
    padding: 10,
    borderRadius: 8,
    backgroundColor: 'rgba(46, 213, 115, 0.12)',
  },
  fastestLabel: {
    fontSize: 12,
    opacity: 0.8,
  },
  fastestValue: {
    fontSize: 15,
    fontWeight: '700',
    marginTop: 2,
  },
  actionsRow: {
    marginTop: 12,
    flexDirection: 'row',
  },
  testBtn: {
    flex: 1,
  },
  progress: {
    marginTop: 10,
    height: 6,
    borderRadius: 3,
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 10,
  },
  chip: {
    marginRight: 4,
    marginBottom: 4,
  },
  rowCard: {
    marginBottom: 8,
  },
  rowContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  rowLeft: {
    flex: 1,
    paddingRight: 10,
  },
  regionName: {
    fontWeight: '600',
  },
  regionMeta: {
    opacity: 0.65,
    marginTop: 2,
    fontSize: 11,
  },
  rowRight: {
    alignItems: 'flex-end',
    minWidth: 72,
  },
  pingText: {
    fontSize: 16,
    fontWeight: '700',
  },
  jitterText: {
    fontSize: 11,
    opacity: 0.7,
    marginTop: 2,
  },
});

export default ServerLatencyScreen;
