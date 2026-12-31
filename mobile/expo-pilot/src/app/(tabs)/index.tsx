import { gradeLabel } from '../../../../src/v2/utils/partitions';
import Feather from '@expo/vector-icons/Feather';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import {
  Button,
  Card,
  color,
  Loading,
  money,
  Notice,
  number,
  Page,
  styles,
} from '../../components/ui';
import { MetricCard } from '../../components/MetricCard';
import { Choice, OptionList, Panel } from '../../components/choice';
import { usePilot } from '../../features/session';
import { businessRoute } from '../../features/menu';
import { TrendChart } from '../../features/TrendChart';
import { RecentActivities } from '../../features/RecentActivities';
import { SpawnForm } from '../../features/SpawnForm';
import {
  dashboardFinance,
  dashboardStock,
} from '../../../../src/v2/utils/mobileDashboard';
import {
  displayDate,
  reportYears,
} from '../../../../src/v2/utils/reportPeriod';
import { dashboardForecastValue, dashboardProduction, dashboardTasks } from '../../../../src/v2/utils/dashboardSummary';
import { growthForecast, type GrowthStock } from '../../../../src/v2/utils/growthForecast';
import { useDashboardProduction } from '../../features/useDashboardProduction';
import { countAlerts } from '../../../../src/v2/utils/dashboardAlerts';
import { outstanding } from '../../../../src/v2/utils/monthlyExpenses';

const sections = [
  { value: 'overview', label: 'Özet' },
  { value: 'finance', label: 'Finans' },
  { value: 'stock', label: 'Stok' },
  { value: 'production', label: 'Üretim' },
] as const;
const quickLinks = [
  { id: '/placement', name: 'Yerleşimi aç' },
  { id: '/tanks', name: 'Tank listesini aç' },
  { id: '/stock', name: 'Güncel stoku gör' },
  { id: '/more', name: 'Diğer menüsü' },
] as const;
export default function Dashboard() {
  const { data, dataError, refresh } = usePilot();
  const [section, setSection] =
    useState<(typeof sections)[number]['value']>('overview');
  const [period, setPeriod] = useState('all');
  const [panel, setPanel] = useState<'quick' | 'expenses' | 'spawn' | 'grading' | null>(
    null,
  );
  const [spawnSaved, setSpawnSaved] = useState(false);
  const router = useRouter();
  const live = useDashboardProduction();
  if (dataError)
    return (
      <Page>
        <Notice warning>{dataError}</Notice>
        <Button onPress={refresh}>Tekrar yükle</Button>
      </Page>
    );
  if (!data) return <Loading />;
  const day = live.day;
  const month = day.slice(0, 7);
  const filter = period === 'all' ? '' : period === 'month' ? month : period;
  // Ana kasa kartı web ile aynı işletme kullanıcısını gösterir.
  const mainOperatorId = 'CEUQM60I32jmou5sA4rU';
  const finance = dashboardFinance(
    {
      ...data.finance,
      cash: data.finance.cash.filter(
        (entry) => entry.userId === mainOperatorId,
      ),
    },
    filter,
    day,
  );
  const stock = dashboardStock(data.stocks);
  const taskSummary = !live.error && !live.taskError && live.batches && live.pairs && live.states
    ? dashboardTasks(live.batches, live.pairs, live.states, day) : undefined;
  const production = section === 'production' && !live.error && live.batches && live.pairs
    ? dashboardProduction(live.batches, live.pairs, filter, day) : undefined;
  const forecast = live.movements && !live.movementError
    ? growthForecast(data.stocks, live.movements, day) : undefined;
  const forecastValue = dashboardForecastValue(forecast?.nextMonth || [], data.fishes || []);
  const countText = (rows: GrowthStock[]) => {
    const net = rows.filter((row) => !row.unknown && !row.estimated).reduce((total, row) => total + row.quantity, 0);
    const estimated = rows.filter((row) => !row.unknown && row.estimated).reduce((total, row) => total + row.quantity, 0);
    return number(net) + ' net / ≈ ' + number(estimated) + ' tahmini';
  };
  const openStock = (stockCount: string) => router.navigate({ pathname: '/stock', params: { stockCount } });
  const openTasks = (taskFilter: string) => router.navigate({ pathname: '/records', params: { screen: 'tasks', taskFilter } });
  const openProduction = (screen: 'fry' | 'pairs') =>
    router.navigate({ pathname: '/records', params: { screen, productionPeriod: filter } });
  const alerts = countAlerts(data.stocks);
  const missing = outstanding(data.finance.expenses, month);
  const periods = [
    { id: 'all', name: 'Tüm dönemler' },
    { id: 'month', name: 'Bu ay' },
    ...reportYears().flatMap((year) => [
      { id: String(year), name: String(year) + ' yılı' },
      ...Array.from({ length: 12 }, (_, i) => {
        const value = String(year) + '-' + String(12 - i).padStart(2, '0');
        return { id: value, name: new Intl.DateTimeFormat('tr-TR', {
          month: 'long', year: 'numeric', timeZone: 'Europe/Istanbul',
        }).format(new Date(value + '-01T12:00:00+03:00')) };
      }),
    ]),
  ];
  return (
    <Page>
      {spawnSaved && <Notice>Yumurta test envanterine kaydedildi.</Notice>}
      <View style={{ gap: 3 }}>
        <Text accessibilityRole="header" style={styles.pageTitle}>
          Genel bakış
        </Text>
        <Text style={styles.muted}>Bom Akvaryum · İşletme özeti</Text>
      </View>
      <View style={local.actions}>
        {section !== 'stock' && (
          <View style={{ flex: 1, maxWidth: 180 }}>
            <Choice
              label="Dönem"
              options={periods}
              value={period}
              onChange={setPeriod}
            />
          </View>
        )}
        <Button icon="plus" onPress={() => setPanel('quick')}>
          Hızlı işlem
        </Button>
      </View>
      <View accessibilityRole="tablist" style={local.tabs}>
        {sections.map((tab) => (
          <Pressable
            key={tab.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: tab.value === section }}
            onPress={() => setSection(tab.value)}
            style={[local.tab, section === tab.value && local.tabActive]}
          >
            <Text
              style={
                section === tab.value ? local.tabTextActive : local.tabText
              }
            >
              {tab.label}
            </Text>
          </Pressable>
        ))}
      </View>
      {(section === 'overview' || section === 'production') && (
        <>
          {(live.error || live.taskError) && <Notice warning>Üretim görevleri okunamadı.</Notice>}
          {live.movementError && <Notice warning>Boylama geçmişi okunamadı.</Notice>}
          <View style={local.alerts}>
            {taskSummary && (
              <>
                <Button outline onPress={() => openTasks('due')}>Kontrol zamanı · {taskSummary.due}</Button>
                <Button outline onPress={() => openTasks('overdue')}>Gecikenler · {taskSummary.overdue}</Button>
              </>
            )}
            {!!forecast?.grading.length && (
              <Button outline onPress={() => setPanel('grading')}>Boylama · {forecast.grading.length}</Button>
            )}
          </View>
        </>
      )}
      {section === 'overview' &&
        (alerts.locations > 0 || missing.length > 0) && (
          <View style={local.alerts}>
            {!!alerts.locations && (
              <Pressable
                accessibilityRole="button"
                style={local.alert}
                onPress={() => openStock('needs-count')}
              >
                <Feather name="alert-triangle" size={15} color={color.amber} />
                <Text style={local.alertText}>Sayım {alerts.locations}</Text>
              </Pressable>
            )}
            {!!missing.length && (
              <Pressable
                accessibilityRole="button"
                style={local.alert}
                onPress={() => setPanel('expenses')}
              >
                <Feather name="alert-triangle" size={15} color={color.amber} />
                <Text style={local.alertText}>
                  Eksik gider {missing.length}
                </Text>
              </Pressable>
            )}
          </View>
        )}
      {(section === 'overview' || section === 'finance') && (
        <>
          <View style={local.grid}>
            <MetricCard
              label="Satış"
              value={money(finance.revenue)}
              detail={finance.salesCount + ' satış'}
              icon="trending-up"
              iconColor={color.teal}
              onPress={() => router.navigate(businessRoute('sales'))}
            />
            <MetricCard
              label="Tahsilat"
              value={money(finance.collected)}
              detail={finance.paymentCount + ' tahsilat'}
              icon="shopping-cart"
              iconColor={color.teal}
              onPress={() => router.navigate(businessRoute('collections'))}
            />
            <MetricCard
              label="Gider"
              value={money(finance.expense)}
              detail={finance.expenseCount + ' gider'}
              icon="trending-down"
              iconColor={color.error}
              onPress={() => router.navigate('/expenses')}
            />
            <MetricCard
              label="Ana kasa"
              value={money(finance.balance)}
              detail="Tüm dönemler"
              icon="credit-card"
              iconColor={color.teal}
              onPress={() => router.navigate('/cash')}
            />
          </View>
          <TrendChart months={finance.months} />
          {section === 'finance' && (
            <Card>
              <Text style={styles.label}>Kalan alacak</Text>
              <Text style={local.amount}>{money(finance.receivable)}</Text>
            </Card>
          )}
          <RecentActivities
            entries={finance.recent.map(({ date, ...entry }) => ({
              ...entry,
              dateLabel: displayDate(date),
            }))}
          />
          {section === 'overview' && (
            <Card>
              <Text style={styles.label}>Üretim özeti</Text>
              <Text style={styles.muted}>
                Net stok {number(stock.exact)} · Tahmini{' '}
                {number(stock.estimated)} · Sayılmadı {number(stock.unknown)} grup
              </Text>
              <Button outline onPress={() => setSection('production')}>
                Üretime git
              </Button>
            </Card>
          )}
        </>
      )}
      {section === 'stock' && (
        <>
          <View style={local.grid}>
            <MetricCard label="Net adet" value={number(stock.exact)}
              detail="Güncel envanter" icon="check-square" onPress={() => openStock('exact')} />
            <MetricCard label="Tahmini adet" value={number(stock.estimated)}
              detail="Güncel envanter" icon="box" onPress={() => openStock('estimated')} />
            <MetricCard label="Sayılmadı" value={number(stock.unknown)}
              detail="Stok grubu" icon="help-circle" onPress={() => openStock('unknown')} />
            <MetricCard label="Stok değeri" value={money(stock.purchaseCost)}
              detail="Net adet · alış maliyeti" icon="box" />
            <MetricCard label="Satış değeri · net adet" value={money(stock.exactSaleValue)}
              detail="Tahmini satış fiyatıyla" icon="trending-up" onPress={() => openStock('exact')} />
            <MetricCard label="Satış değeri · tahmini adet" value={'≈ ' + money(stock.estimatedSaleValue)}
              detail="Tahmini satış fiyatıyla" icon="trending-up" onPress={() => openStock('estimated')} />
          </View>
          <Button outline icon="list" onPress={() => router.navigate('/stock')}>
            Türlere göre stok
          </Button>
        </>
      )}
      {section === 'production' && (
        <>
          <Card>
            <Text style={styles.label}>Üretim sonuçları · {filter || 'Tüm dönemler'}</Text>
            {live.error ? <Notice warning>Üretim kayıtları okunamadı.</Notice> : !production ? (
              <Text style={styles.muted}>Üretim verisi yükleniyor…</Text>
            ) : (
              <>
                <Text style={styles.muted}>
                  {number(production.eggs.events)} yumurtlama kaydı · {number(production.eggs.exact)} net yumurta · ≈ {number(production.eggs.estimated)} tahmini · {number(production.eggs.unknown)} adedi bilinmeyen kayıt
                </Text>
                <Text style={styles.muted}>
                  Çift çıkım sonuçları · {number(production.swimming)} çıktı / {number(production.failed)} çıkmadı / {number(production.pending)} bekliyor
                </Text>
                <Text style={styles.muted}>Çıkım adedi · {number(production.hatchExact)} net / ≈ {number(production.hatchEstimated)} tahmini</Text>
                <Text style={styles.muted}>Büyütmeye çıkan · {number(production.exact)} net / ≈ {number(production.estimated)} tahmini</Text>
              </>
            )}
            <View style={local.alerts}>
              <Button outline onPress={() => openProduction('pairs')}>Damızlık çiftler</Button>
              <Button outline onPress={() => openProduction('fry')}>Yavru takibi</Button>
            </View>
          </Card>
          <Card>
            <Text style={styles.label}>Gelecek ay satış boyu tahmini</Text>
            {live.movementError ? <Notice warning>Boylama geçmişi okunamadı.</Notice> : !forecast ? (
              <Text style={styles.muted}>Stok ve boylama geçmişi yükleniyor…</Text>
            ) : (
              <>
                <Text style={styles.muted}>{displayDate(forecast.monthStart)} – {displayDate(forecast.monthEnd)}</Text>
                <Text style={styles.label}>Şu anda hazır · {countText(forecast.ready)}</Text>
                {forecast.nextMonth.length ? (
                  <>
                    <Text style={styles.label}>Gelecek ay · {countText(forecast.nextMonth.map((row) => row.stock))}</Text>
                    <Text style={styles.muted}>Potansiyel değer · {money(forecastValue.total)}
                      {forecastValue.unpriced ? ' · ' + forecastValue.unpriced + ' fiyatı eksik grup' : ''}
                    </Text>
                    {forecastValue.groups.map(({ name, rows, value }) => (
                      <Text key={rows[0].stock.fishTypeId} style={styles.muted}>
                        {name} · {countText(rows.map((row) => row.stock))} · {money(value)}
                      </Text>
                    ))}
                  </>
                ) : <Text style={styles.muted}>Güvenilir tahmin henüz yok.</Text>}
                {!!forecast.uncertain && <Text style={styles.muted}>{forecast.uncertain} grup için veri yetersiz.</Text>}
                {!!forecast.overdue && <Text style={styles.muted}>{forecast.overdue} grup satış boyu kontrolü bekliyor.</Text>}
              </>
            )}
          </Card>
          <Button outline icon="map" onPress={() => router.navigate('/placement')}>Yerleşimi aç</Button>
        </>
      )}
      {panel === 'spawn' && (
        <SpawnForm
          onClose={() => setPanel(null)}
          onSaved={() => {
            setPanel(null);
            setSpawnSaved(true);
            setSection('production');
          }}
        />
      )}
      {panel && panel !== 'spawn' && (
        <Panel
          title={panel === 'quick' ? 'Hızlı işlem' : panel === 'grading' ? 'Boylama' : 'Eksik giderler'}
          onClose={() => setPanel(null)}
        >
          {panel === 'quick' ? (
            <OptionList
              options={[
                { id: 'spawn', name: 'Çiftten yavru al' },
                ...quickLinks,
              ]}
              onChange={(id) => {
                if (id === 'spawn') {
                  setSpawnSaved(false);
                  setPanel('spawn');
                  return;
                }
                const link = quickLinks.find((item) => item.id === id);
                setPanel(null);
                if (link) router.navigate(link.id);
              }}
            />
          ) : panel === 'grading' ? (
            <OptionList
              options={(forecast?.grading || []).flatMap(({ stock, target, day }) => stock.id ? [{
                id: stock.id,
                name: (stock.tankName || data.tanks.find((tank) => tank.id === stock.tankId)?.code || 'Tank') + ' · ' + stock.fishTypeName,
                detail: gradeLabel(stock.grade) + ' → ' + gradeLabel(target) + ' · ' + displayDate(day),
              }] : [])}
              onChange={(id) => {
                setPanel(null);
                router.navigate({ pathname: '/records', params: { screen: 'stock-operations', stock: id, operation: 'move' } });
              }}
            />
          ) : (
            missing.map((item) => (
              <Text key={item.id} style={styles.label}>
                {item.name}
              </Text>
            ))
          )}
        </Panel>
      )}
    </Page>
  );
}

const local = StyleSheet.create({
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    justifyContent: 'space-between',
  },
  tabs: {
    flexDirection: 'row',
    gap: 12,
    borderBottomWidth: 1,
    borderBottomColor: color.edge,
  },
  tab: {
    minHeight: 42,
    paddingHorizontal: 4,
    justifyContent: 'center',
    borderBottomWidth: 3,
    borderBottomColor: 'transparent',
  },
  tabActive: { borderBottomColor: color.teal },
  tabText: { color: color.muted, fontSize: 13, fontWeight: '600' },
  tabTextActive: { color: color.teal, fontSize: 13, fontWeight: '700' },
  alerts: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  alert: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    flexGrow: 1,
    paddingHorizontal: 9,
    gap: 6,
    borderRadius: 8,
    backgroundColor: color.white,
  },
  alertText: { color: color.ink, fontSize: 13, fontWeight: '600' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  amount: {
    color: color.ink,
    fontSize: 18,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
});
