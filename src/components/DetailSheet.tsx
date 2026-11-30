import React from 'react';
import { Linking, Modal, ScrollView, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, type } from '../theme';
import { useOrg, useStore } from '../store';
import { Button, Chip, ChipRow } from './ui';
import { EventCard } from './EventCard';
import { dayNum, monthShort, todayISO, weekday } from '../dates';

const withScheme = (url: string) => (/^https?:\/\//i.test(url) ? url : `https://${url}`);

/**
 * One bottom sheet for both event details and club/business profiles. Opening an event
 * from a profile swaps the content instead of stacking a second iOS sheet; closing the
 * event goes back to the profile.
 */
export function DetailSheet() {
  const { openEventId, openOrgId, openEvent, openOrg } = useStore();
  const visible = !!(openEventId || openOrgId);
  const closeAll = () => { openEvent(null); openOrg(null); };
  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={closeAll}>
      <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={{ paddingBottom: 60 }}>
        {openEventId ? <EventView id={openEventId} /> : openOrgId ? <OrgView id={openOrgId} /> : null}
      </ScrollView>
    </Modal>
  );
}

function EventView({ id }: { id: string }) {
  const { events, savedEvents, toggleSaved, openEvent, openOrg, openOrgId } = useStore();
  const ev = events.find((e) => e.id === id);
  const org = useOrg(ev?.orgId ?? '');
  if (!ev) return null;
  const following = savedEvents.includes(ev.id);
  return (
    <>
      <LinearGradient colors={[...colors.headerGradient]} style={{ height: 170, justifyContent: 'flex-end', padding: 18 }}>
        <Text style={{ fontSize: 13, fontWeight: '800', color: colors.navy, letterSpacing: 1.5 }}>
          {monthShort(ev.date)} {dayNum(ev.date)} · {ev.category.toUpperCase()}
        </Text>
      </LinearGradient>
      <View style={{ padding: 18 }}>
        <Text style={type.title}>{ev.name}</Text>
        <Text style={[type.body, { marginTop: 8, fontWeight: '600' }]}>{weekday(ev.date)} · {ev.time}</Text>
        <Text style={[type.body, { marginTop: 2 }]}>{ev.location}</Text>
        <Text style={[type.small, { marginTop: 2 }]}>
          by{' '}
          {org ? (
            <Text style={{ color: colors.blue, fontWeight: '700' }} onPress={() => { openEvent(null); openOrg(org.id); }}>{org.name}</Text>
          ) : 'Unknown'}{' '}· {ev.cost}
        </Text>
        <Text style={[type.body, { marginTop: 16, lineHeight: 21 }]}>{ev.description}</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 20 }}>
          <Button variant={following ? 'blue' : 'dark'} label={following ? '✓ Following' : 'Follow event'} onPress={() => toggleSaved(ev.id)} />
          {ev.registrationLink ? <Button variant="light" label="Register" onPress={() => Linking.openURL(withScheme(ev.registrationLink!))} /> : null}
          <Button variant="light" label={openOrgId ? '‹ Back' : 'Close'} onPress={() => openEvent(null)} />
        </View>
      </View>
    </>
  );
}

function OrgView({ id }: { id: string }) {
  const { orgs, approvedEvents, followedOrgs, toggleFollow, openEvent, openOrg } = useStore();
  const org = orgs.find((o) => o.id === id);
  if (!org) return null;
  const following = followedOrgs.includes(org.id);
  const upcoming = approvedEvents.filter((e) => e.orgId === org.id && e.date >= todayISO());
  return (
    <>
      <LinearGradient colors={[...colors.headerGradient]} style={{ height: 150, justifyContent: 'flex-end', padding: 18 }}>
        <Text style={{ fontSize: 13, fontWeight: '800', color: colors.navy, letterSpacing: 1.5 }}>
          {org.type === 'club' ? 'CLUB' : 'LOCAL BUSINESS'} · {org.category.toUpperCase()}
        </Text>
      </LinearGradient>
      <View style={{ padding: 18 }}>
        <Text style={type.title}>{org.name}</Text>
        <Text style={[type.small, { marginTop: 4 }]}>{org.followers} followers · {upcoming.length} upcoming</Text>
        {org.description ? <Text style={[type.body, { marginTop: 14, lineHeight: 21 }]}>{org.description}</Text> : null}
        <View style={{ marginTop: 12 }}>
          <ChipRow>
            {org.email ? <Chip label={org.email} onPress={() => Linking.openURL(`mailto:${org.email}`)} /> : null}
            {org.website ? <Chip label={org.website.replace(/^https?:\/\//i, '')} onPress={() => Linking.openURL(withScheme(org.website))} /> : null}
          </ChipRow>
        </View>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 18, marginBottom: 22 }}>
          <Button variant={following ? 'blue' : 'dark'} label={following ? '✓ Following' : 'Follow'} onPress={() => toggleFollow(org.id)} />
          <Button variant="light" label="Close" onPress={() => openOrg(null)} />
        </View>
        <Text style={[type.h2, { color: colors.navy, marginBottom: 10 }]}>Upcoming events</Text>
        {upcoming.map((e) => <EventCard key={e.id} event={e} onPress={() => openEvent(e.id)} />)}
        {!upcoming.length && <Text style={type.body}>Nothing scheduled yet. Follow to see new events in your calendar.</Text>}
      </View>
    </>
  );
}
