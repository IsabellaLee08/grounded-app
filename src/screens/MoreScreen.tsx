import React, { useState } from 'react';
import { Alert, Pressable, Text, View } from 'react-native';
import { colors, type } from '../theme';
import { Button, Card, Chip, ChipRow, Field, Header, Screen, Segmented } from '../components/ui';
import { EventCard } from '../components/EventCard';
import { OrgCard } from '../components/OrgCard';
import { Survey } from '../components/Survey';
import { useStore } from '../store';
import { AppEvent, CATEGORIES, Category, EventInput, Org, OrgInput } from '../types';
import { isValidISO, todayISO } from '../dates';

type Route =
  | { name: 'home' }
  | { name: 'following' }
  | { name: 'register' }
  | { name: 'org' }
  | { name: 'editOrg' }
  | { name: 'eventForm'; event?: AppEvent }
  | { name: 'admin' };

export default function MoreScreen() {
  const [route, go] = useState<Route>({ name: 'home' });
  const home = () => go({ name: 'home' });
  const org = () => go({ name: 'org' });
  switch (route.name) {
    case 'following': return <Following back={home} />;
    case 'register': return <Register back={home} />;
    case 'org': return <OrgDashboard back={home} go={go} />;
    case 'editOrg': return <EditOrg back={org} />;
    case 'eventForm': return <EventForm back={org} event={route.event} />;
    case 'admin': return <Admin back={home} />;
    default: return <Home go={go} />;
  }
}

const statusText = (o: Org) =>
  o.status === 'approved' ? 'Approved · post and edit events' : o.status === 'pending' ? 'Waiting for approval' : 'Not approved';

function Home({ go }: { go: (r: Route) => void }) {
  const { profile, isAdmin, pendingEvents, pendingOrgs, savedEvents, followedOrgs, myOrg, signOut, session } = useStore();
  const [survey, setSurvey] = useState(false);
  return (
    <Screen>
      <Header eyebrow="You" title={profile.name ? profile.name : 'Your profile'} dot />
      <Card style={{ padding: 16, marginBottom: 16 }}>
        <Text style={type.body}>{profile.major || 'No major yet'}{profile.age ? ` · ${profile.age}` : ''}</Text>
        {profile.bio ? <Text style={[type.small, { marginTop: 6 }]}>{profile.bio}</Text> : null}
        <View style={{ marginTop: 10 }}>
          <ChipRow>{profile.interests.map((i) => <Chip key={i} label={i} tone="blue" />)}</ChipRow>
        </View>
        <Button small variant="light" label={profile.onboarded ? 'Edit survey' : 'Take survey'} onPress={() => setSurvey(true)} style={{ marginTop: 12, alignSelf: 'flex-start' }} />
      </Card>
      <Row title="Following" sub={`${followedOrgs.length} clubs & businesses · ${savedEvents.length} events`} onPress={() => go({ name: 'following' })} />
      {myOrg ? (
        <Row title={myOrg.name} sub={statusText(myOrg)} onPress={() => go({ name: 'org' })} />
      ) : (
        <Row title="Register a club or business" sub="Get approved, then post events to students" onPress={() => go({ name: 'register' })} />
      )}
      {isAdmin && (
        <Row title="Review queue" sub={`${pendingOrgs.length} registrations · ${pendingEvents.length} events waiting`} onPress={() => go({ name: 'admin' })} />
      )}
      <Text style={[type.small, { marginTop: 14 }]}>{session?.user.email}{isAdmin ? ' · admin' : ''}</Text>
      <Button variant="light" small label="Sign out" onPress={signOut} style={{ marginTop: 8, alignSelf: 'flex-start' }} />
      <Survey visible={survey} onClose={() => setSurvey(false)} />
    </Screen>
  );
}

const Row = ({ title, sub, onPress }: { title: string; sub: string; onPress: () => void }) => (
  <Card style={{ marginBottom: 10 }}>
    <Pressable onPress={onPress} style={{ padding: 16, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
      <View style={{ flex: 1 }}>
        <Text style={type.h2}>{title}</Text>
        <Text style={type.small}>{sub}</Text>
      </View>
      <Text style={{ fontSize: 24, color: colors.navy }}>›</Text>
    </Pressable>
  </Card>
);

const Back = ({ onPress }: { onPress: () => void }) => (
  <Button small variant="light" label="‹ Back" onPress={onPress} style={{ alignSelf: 'flex-start', marginBottom: 12 }} />
);

const Label = ({ children }: { children: string }) => (
  <Text style={[type.small, { fontWeight: '700', color: colors.ink, marginTop: 4, marginBottom: 6 }]}>{children}</Text>
);

// ---------- Following ----------
function Following({ back }: { back: () => void }) {
  const { approvedOrgs, followedOrgs, followingEvents } = useStore();
  const orgs = approvedOrgs.filter((o) => followedOrgs.includes(o.id));
  const upcoming = followingEvents.filter((e) => e.date >= todayISO());
  return (
    <Screen>
      <Back onPress={back} />
      <Header eyebrow="Following" title="Your clubs & events" />
      <Text style={[type.h2, { color: colors.navy, marginBottom: 10 }]}>Upcoming</Text>
      {upcoming.map((e) => <EventCard key={e.id} event={e} />)}
      {!upcoming.length && <Text style={[type.body, { marginBottom: 14 }]}>Nothing coming up from what you follow.</Text>}
      <Text style={[type.h2, { color: colors.navy, marginVertical: 10 }]}>Clubs & businesses</Text>
      {orgs.map((o) => <OrgCard key={o.id} org={o} />)}
      {!orgs.length && <Text style={type.body}>Follow clubs and businesses in Discover and their events land in your calendar.</Text>}
    </Screen>
  );
}

// ---------- Club / business profile form ----------
function OrgForm({ initial, submitLabel, onSubmit }: { initial: OrgInput; submitLabel: string; onSubmit: (o: OrgInput) => Promise<void> }) {
  const [f, setF] = useState(initial);
  const [busy, setBusy] = useState(false);
  const set = (k: keyof OrgInput) => (v: string) => setF({ ...f, [k]: v });
  const send = async () => {
    if (!f.name.trim()) return Alert.alert('Missing info', 'Add a name.');
    if (!f.description.trim()) return Alert.alert('Missing info', 'Add a short description so students know who you are.');
    setBusy(true);
    await onSubmit(f);
    setBusy(false);
  };
  return (
    <>
      <Label>Type</Label>
      <Segmented options={['Club', 'Business']} value={f.type === 'club' ? 'Club' : 'Business'} onChange={(v) => setF({ ...f, type: v === 'Club' ? 'club' : 'business' })} />
      <Field label="Name" value={f.name} onChangeText={set('name')} placeholder={f.type === 'club' ? 'Hoos Who Code' : 'Corner Coffee Co.'} />
      <Field label="Description" value={f.description} onChangeText={set('description')} multiline placeholder="What you do and who should follow you" />
      <Field label="Contact email" value={f.email} onChangeText={set('email')} autoCapitalize="none" keyboardType="email-address" />
      <Field label="Website or Instagram (optional)" value={f.website} onChangeText={set('website')} autoCapitalize="none" keyboardType="url" />
      <Label>Category</Label>
      <ChipRow>{CATEGORIES.map((c) => <Chip key={c} label={c} active={f.category === c} onPress={() => setF({ ...f, category: c })} />)}</ChipRow>
      <Button label={busy ? 'Please wait…' : submitLabel} onPress={busy ? () => {} : send} style={{ marginTop: 20 }} />
    </>
  );
}

function Register({ back }: { back: () => void }) {
  const { registerOrg, session } = useStore();
  const blank: OrgInput = { name: '', type: 'club', category: 'Social', description: '', email: session?.user.email ?? '', website: '' };
  return (
    <Screen>
      <Back onPress={back} />
      <Header eyebrow="Clubs & businesses" title="Register" />
      <Text style={[type.body, { marginBottom: 14 }]}>
        Tell us about your club or business. Once it's approved you can post events, and students who follow you see them in their calendar.
      </Text>
      <OrgForm initial={blank} submitLabel="Submit for approval" onSubmit={async (o) => {
        const err = await registerOrg(o);
        if (err) return Alert.alert('Could not register', err);
        Alert.alert('Submitted', "We'll review your registration. You can post events as soon as it's approved.", [{ text: 'OK', onPress: back }]);
      }} />
    </Screen>
  );
}

function EditOrg({ back }: { back: () => void }) {
  const { myOrg, updateOrg } = useStore();
  if (!myOrg) return <Screen><Back onPress={back} /></Screen>;
  const { name, type: t, category, description, email, website } = myOrg;
  return (
    <Screen>
      <Back onPress={back} />
      <Header eyebrow="Profile" title="Edit profile" />
      <OrgForm initial={{ name, type: t, category, description, email, website }} submitLabel="Save profile" onSubmit={async (o) => {
        const err = await updateOrg(myOrg.id, o);
        if (err) return Alert.alert('Could not save', err);
        back();
      }} />
    </Screen>
  );
}

// ---------- Club / business dashboard ----------
function OrgDashboard({ back, go }: { back: () => void; go: (r: Route) => void }) {
  const { myOrg, events, deleteOrg, deleteEvent, openOrg } = useStore();
  if (!myOrg) return <Screen><Back onPress={back} /><Text style={type.body}>No club or business on this account.</Text></Screen>;
  const mine = events.filter((e) => e.orgId === myOrg.id).sort((a, b) => a.date.localeCompare(b.date));
  const upcoming = mine.filter((e) => e.date >= todayISO());
  const past = mine.filter((e) => e.date < todayISO());

  const confirmDelete = (e: AppEvent) =>
    Alert.alert('Delete event?', `"${e.name}" will be removed for everyone.`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => { const err = await deleteEvent(e.id); if (err) Alert.alert('Could not delete', err); } },
    ]);
  const startOver = () =>
    Alert.alert('Delete this registration?', 'You can register again afterwards.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: async () => { const err = await deleteOrg(myOrg.id); if (err) Alert.alert('Could not delete', err); else back(); } },
    ]);

  return (
    <Screen>
      <Back onPress={back} />
      <Header eyebrow={myOrg.type === 'club' ? 'Your club' : 'Your business'} title={myOrg.name} />
      <Card style={{ padding: 16, marginBottom: 16 }}>
        <Text style={[type.h2, { color: myOrg.status === 'rejected' ? colors.danger : colors.navy }]}>{statusText(myOrg)}</Text>
        <Text style={[type.small, { marginTop: 4 }]}>
          {myOrg.status === 'pending' && "An admin is reviewing your registration. You'll be able to post events once it's approved."}
          {myOrg.status === 'approved' && `${myOrg.followers} followers · ${upcoming.length} upcoming events`}
          {myOrg.status === 'rejected' && 'Your registration was not approved. You can delete it and register again.'}
        </Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
          <Button small variant="light" label="Edit profile" onPress={() => go({ name: 'editOrg' })} />
          {myOrg.status === 'approved' && <Button small variant="light" label="View public profile" onPress={() => openOrg(myOrg.id)} />}
          {myOrg.status === 'rejected' && <Button small variant="danger" label="Delete registration" onPress={startOver} />}
        </View>
      </Card>

      {myOrg.status === 'approved' && (
        <>
          <Button label="+ Post an event" onPress={() => go({ name: 'eventForm' })} style={{ marginBottom: 16 }} />
          <Text style={[type.h2, { color: colors.navy, marginBottom: 10 }]}>Upcoming</Text>
          {upcoming.map((e) => <ManagedEvent key={e.id} event={e} onEdit={() => go({ name: 'eventForm', event: e })} onDelete={() => confirmDelete(e)} />)}
          {!upcoming.length && <Text style={[type.body, { marginBottom: 14 }]}>No upcoming events. Post one and it goes straight to the feed.</Text>}
          {past.length > 0 && <Text style={[type.h2, { color: colors.navy, marginVertical: 10 }]}>Past</Text>}
          {past.map((e) => <ManagedEvent key={e.id} event={e} onEdit={() => go({ name: 'eventForm', event: e })} onDelete={() => confirmDelete(e)} />)}
        </>
      )}
    </Screen>
  );
}

const ManagedEvent = ({ event, onEdit, onDelete }: { event: AppEvent; onEdit: () => void; onDelete: () => void }) => (
  <Card style={{ padding: 14, marginBottom: 10 }}>
    <Text style={type.h2}>{event.name}</Text>
    <Text style={type.small}>{event.date} · {event.time} · {event.location}</Text>
    <Text style={type.small}>{event.category} · {event.cost} · {event.followers} following</Text>
    <View style={{ flexDirection: 'row', gap: 8, marginTop: 10 }}>
      <Button small variant="light" label="Edit" onPress={onEdit} />
      <Button small variant="danger" label="Delete" onPress={onDelete} />
    </View>
  </Card>
);

// ---------- Post / edit an event ----------
function EventForm({ back, event }: { back: () => void; event?: AppEvent }) {
  const { postEvent, updateEvent } = useStore();
  const [f, setF] = useState({
    name: event?.name ?? '', date: event?.date ?? '', time: event?.time ?? '', location: event?.location ?? '',
    description: event?.description ?? '', cost: event?.cost ?? 'Free', registrationLink: event?.registrationLink ?? '',
  });
  const [cat, setCat] = useState<Category>(event?.category ?? 'Social');
  const [busy, setBusy] = useState(false);
  const set = (k: keyof typeof f) => (v: string) => setF({ ...f, [k]: v });

  const send = async () => {
    if (!f.name.trim() || !f.location.trim() || !f.time.trim()) return Alert.alert('Missing info', 'Name, time, and location are required.');
    if (!isValidISO(f.date)) return Alert.alert('Date format', 'Use YYYY-MM-DD, e.g. 2026-12-03.');
    const input: EventInput = { ...f, registrationLink: f.registrationLink || undefined, category: cat };
    setBusy(true);
    const err = event ? await updateEvent(event.id, input) : await postEvent(input);
    setBusy(false);
    if (err) return Alert.alert(event ? 'Could not save' : 'Could not post', err);
    Alert.alert(event ? 'Saved' : 'Posted', event ? 'Your changes are live.' : 'Your event is live in the feed and in your followers’ calendars.', [{ text: 'OK', onPress: back }]);
  };

  return (
    <Screen>
      <Back onPress={back} />
      <Header eyebrow="Events" title={event ? 'Edit event' : 'Post an event'} />
      <Field label="Event name" value={f.name} onChangeText={set('name')} />
      <Field label="Date (YYYY-MM-DD)" value={f.date} onChangeText={set('date')} placeholder={todayISO()} autoCapitalize="none" />
      <Field label="Time" value={f.time} onChangeText={set('time')} placeholder="6:30 PM" />
      <Field label="Location" value={f.location} onChangeText={set('location')} />
      <Field label="Cost" value={f.cost} onChangeText={set('cost')} />
      <Field label="Registration link (optional)" value={f.registrationLink} onChangeText={set('registrationLink')} autoCapitalize="none" keyboardType="url" />
      <Field label="Description" value={f.description} onChangeText={set('description')} multiline />
      <Label>Category</Label>
      <ChipRow>{CATEGORIES.map((c) => <Chip key={c} label={c} active={cat === c} onPress={() => setCat(c)} />)}</ChipRow>
      <Button label={busy ? 'Please wait…' : event ? 'Save changes' : 'Post event'} onPress={busy ? () => {} : send} style={{ marginTop: 20 }} />
    </Screen>
  );
}

// ---------- Admin ----------
function Admin({ back }: { back: () => void }) {
  const { pendingOrgs, pendingEvents, orgs, reviewOrg, reviewEvent } = useStore();
  const decided = orgs.filter((o) => o.ownerId && o.status !== 'pending');
  const review = async (o: Org, status: 'approved' | 'rejected') => {
    const err = await reviewOrg(o.id, status);
    if (err) Alert.alert('Could not update', err);
  };
  return (
    <Screen>
      <Back onPress={back} />
      <Header eyebrow="Admin" title="Review queue" />
      <Text style={[type.h2, { color: colors.navy, marginBottom: 10 }]}>Club & business registrations</Text>
      {pendingOrgs.map((o) => (
        <Card key={o.id} style={{ padding: 14, marginBottom: 12 }}>
          <Text style={type.h2}>{o.name}</Text>
          <Text style={type.small}>{o.type === 'club' ? 'Club' : 'Business'} · {o.category}{o.email ? ` · ${o.email}` : ''}</Text>
          {o.website ? <Text style={type.small}>{o.website}</Text> : null}
          <Text style={[type.body, { marginVertical: 10 }]}>{o.description}</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Button small label="Approve" onPress={() => review(o, 'approved')} />
            <Button small variant="danger" label="Reject" onPress={() => review(o, 'rejected')} />
          </View>
        </Card>
      ))}
      {!pendingOrgs.length && <Text style={[type.body, { marginBottom: 14 }]}>No registrations waiting.</Text>}

      {pendingEvents.length > 0 && <Text style={[type.h2, { color: colors.navy, marginVertical: 10 }]}>Events waiting</Text>}
      {pendingEvents.map((e) => (
        <Card key={e.id} style={{ padding: 14, marginBottom: 12 }}>
          <Text style={type.h2}>{e.name}</Text>
          <Text style={type.small}>{e.date} · {e.time} · {e.location}</Text>
          <Text style={[type.small, { color: colors.ink }]}>by {orgs.find((o) => o.id === e.orgId)?.name} · {e.category} · {e.cost}</Text>
          <Text style={[type.body, { marginVertical: 10 }]}>{e.description}</Text>
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Button small label="Approve & publish" onPress={() => reviewEvent(e.id, 'approved')} />
            <Button small variant="danger" label="Reject" onPress={() => reviewEvent(e.id, 'rejected')} />
          </View>
        </Card>
      ))}

      {decided.length > 0 && <Text style={[type.h2, { color: colors.navy, marginVertical: 10 }]}>Already reviewed</Text>}
      {decided.map((o) => (
        <Card key={o.id} style={{ padding: 14, marginBottom: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ flex: 1 }}>
            <Text style={type.h2}>{o.name}</Text>
            <Text style={type.small}>{o.status === 'approved' ? 'Approved' : 'Rejected'}</Text>
          </View>
          {o.status === 'approved'
            ? <Button small variant="danger" label="Revoke" onPress={() => review(o, 'rejected')} />
            : <Button small variant="light" label="Approve" onPress={() => review(o, 'approved')} />}
        </Card>
      ))}
    </Screen>
  );
}
