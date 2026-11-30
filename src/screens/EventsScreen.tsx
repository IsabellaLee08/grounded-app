import React, { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { type } from '../theme';
import { Chip, Header, Screen, Segmented } from '../components/ui';
import { EventCard } from '../components/EventCard';
import { useStore } from '../store';
import { CATEGORIES } from '../types';
import { todayISO } from '../dates';

export default function EventsScreen() {
  const { approvedEvents, followingEvents } = useStore();
  const [tab, setTab] = useState('All');
  const [cat, setCat] = useState<string>('All');
  const source = tab === 'Following' ? followingEvents : approvedEvents;
  const list = source.filter((e) => e.date >= todayISO() && (cat === 'All' || e.category === cat));
  return (
    <Screen>
      <Header eyebrow="Events" title="This week on Grounds" />
      <Segmented options={['All', 'Following']} value={tab} onChange={setTab} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 14, marginHorizontal: -18 }} contentContainerStyle={{ paddingHorizontal: 18, gap: 6 }}>
        {['All', ...CATEGORIES].map((c) => <Chip key={c} label={c} active={cat === c} onPress={() => setCat(c)} />)}
      </ScrollView>
      {list.map((e) => <EventCard key={e.id} event={e} />)}
      {!list.length && (
        <View style={{ padding: 20 }}>
          <Text style={[type.body, { textAlign: 'center' }]}>
            {tab === 'Following'
              ? 'Follow clubs and businesses in Discover, or tap Follow on an event, and their events show up here.'
              : 'No upcoming events yet.'}
          </Text>
        </View>
      )}
    </Screen>
  );
}
