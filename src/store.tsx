import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from './supabase';
import { AppEvent, EventInput, Org, OrgInput, Profile } from './types';
import { Recommendation, recommend } from './recommend';

const EMPTY_PROFILE: Profile = { name: '', email: '', major: '', age: '', bio: '', interests: [], onboarded: false };

interface Store {
  session: Session | null;
  authReady: boolean;
  ready: boolean;
  profile: Profile;
  isAdmin: boolean;
  events: AppEvent[];
  orgs: Org[];
  savedEvents: string[];
  followedOrgs: string[];
  recs: Recommendation[];
  approvedOrgs: Org[];
  approvedEvents: AppEvent[];
  /** Events from clubs/businesses you follow, plus events you follow (past and upcoming). */
  followingEvents: AppEvent[];
  pendingEvents: AppEvent[];
  pendingOrgs: Org[];
  /** The club/business this account runs, if any. */
  myOrg: Org | undefined;
  openEventId: string | null;
  openEvent: (id: string | null) => void;
  openOrgId: string | null;
  openOrg: (id: string | null) => void;
  signIn: (email: string, password: string) => Promise<string | null>;
  signUp: (email: string, password: string) => Promise<string | null>;
  signOut: () => Promise<void>;
  toggleSaved: (id: string) => void;
  toggleFollow: (id: string) => void;
  saveProfile: (p: Profile) => Promise<void>;
  registerOrg: (o: OrgInput) => Promise<string | null>;
  updateOrg: (id: string, o: OrgInput) => Promise<string | null>;
  deleteOrg: (id: string) => Promise<string | null>;
  postEvent: (e: EventInput) => Promise<string | null>;
  updateEvent: (id: string, e: EventInput) => Promise<string | null>;
  deleteEvent: (id: string) => Promise<string | null>;
  reviewOrg: (id: string, status: 'approved' | 'rejected') => Promise<string | null>;
  reviewEvent: (id: string, status: 'approved' | 'rejected') => Promise<void>;
  refresh: () => Promise<void>;
}

const Ctx = createContext<Store>(null as never);
export const useStore = () => useContext(Ctx);
export const useOrg = (id: string) => useStore().orgs.find((o) => o.id === id);

const toEvent = (r: any, counts: Record<string, number>): AppEvent => ({
  id: r.id, name: r.name, date: r.date, time: r.time, location: r.location,
  description: r.description, cost: r.cost, registrationLink: r.registration_link ?? undefined,
  category: r.category, orgId: r.org_id, status: r.status,
  popularMajors: r.popular_majors?.length ? r.popular_majors : undefined,
  followers: counts[r.id] ?? 0,
});

const toOrg = (r: any, counts: Record<string, number>): Org => ({
  id: r.id, name: r.name, type: r.type, category: r.category,
  description: r.description, email: r.email, website: r.website ?? '',
  ownerId: r.owner_id ?? undefined, status: r.status, followers: counts[r.id] ?? 0,
});

const eventRow = (e: EventInput) => ({
  name: e.name.trim(), date: e.date, time: e.time.trim(), location: e.location.trim(),
  description: e.description.trim(), cost: e.cost.trim() || 'Free',
  registration_link: e.registrationLink?.trim() || null, category: e.category,
});

const orgRow = (o: OrgInput) => ({
  name: o.name.trim(), type: o.type, category: o.category, description: o.description.trim(),
  email: o.email.trim(), website: o.website.trim(),
});

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [ready, setReady] = useState(false);
  const [profile, setProfile] = useState<Profile>(EMPTY_PROFILE);
  const [isAdmin, setIsAdmin] = useState(false);
  const [events, setEvents] = useState<AppEvent[]>([]);
  const [orgs, setOrgs] = useState<Org[]>([]);
  const [savedEvents, setSaved] = useState<string[]>([]);
  const [followedOrgs, setFollowed] = useState<string[]>([]);
  const [openEventId, openEvent] = useState<string | null>(null);
  const [openOrgId, openOrg] = useState<string | null>(null);
  const uid = session?.user.id;

  // --- auth session ---
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setSession(data.session); setAuthReady(true); });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setSession(s));
    return () => sub.subscription.unsubscribe();
  }, []);

  // --- load everything from the database ---
  const refresh = useCallback(async () => {
    if (!uid) return;
    const [p, o, e, se, f, ec, oc] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', uid).maybeSingle(),
      supabase.from('organizations').select('*').order('name'),
      supabase.from('events').select('*').order('date'),
      supabase.from('saved_events').select('event_id').eq('user_id', uid),
      supabase.from('follows').select('org_id').eq('user_id', uid),
      supabase.rpc('event_follower_counts'),
      supabase.rpc('org_follower_counts'),
    ]);
    const evCounts: Record<string, number> = {};
    ((ec.data as any[]) ?? []).forEach((r) => (evCounts[r.event_id] = r.n));
    const orgCounts: Record<string, number> = {};
    ((oc.data as any[]) ?? []).forEach((r) => (orgCounts[r.org_id] = r.n));

    if (p.data) {
      setProfile({
        name: p.data.name, email: p.data.email, major: p.data.major, age: p.data.age,
        bio: p.data.bio, interests: p.data.interests ?? [], onboarded: p.data.onboarded,
      });
      setIsAdmin(!!p.data.is_admin);
    }
    setOrgs((o.data ?? []).map((r) => toOrg(r, orgCounts)));
    setEvents((e.data ?? []).map((r) => toEvent(r, evCounts)));
    setSaved((se.data ?? []).map((r: any) => r.event_id));
    setFollowed((f.data ?? []).map((r: any) => r.org_id));
    setReady(true);
  }, [uid]);

  useEffect(() => {
    if (!uid) {
      setReady(false); setProfile(EMPTY_PROFILE); setIsAdmin(false);
      setEvents([]); setOrgs([]); setSaved([]); setFollowed([]);
      return;
    }
    refresh();
    // Live updates: when anyone's event or club changes, everyone's feed refreshes.
    const ch = supabase
      .channel('grounded-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'events' }, () => refresh())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'organizations' }, () => refresh())
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [uid, refresh]);

  const bump = (id: string, d: number) =>
    <T extends { id: string; followers: number }>(list: T[]) =>
      list.map((x) => (x.id === id ? { ...x, followers: Math.max(0, x.followers + d) } : x));

  // Run a write, refresh on success, and hand back the error text (or null).
  const write = async (op: PromiseLike<{ error: { message: string } | null }>) => {
    const { error } = await op;
    if (!error) await refresh();
    return error?.message ?? null;
  };

  const approvedOrgs = orgs.filter((o) => o.status === 'approved');
  const approvedOrgIds = new Set(approvedOrgs.map((o) => o.id));
  const approvedEvents = events
    .filter((e) => e.status === 'approved' && approvedOrgIds.has(e.orgId))
    .sort((a, b) => a.date.localeCompare(b.date));
  const myOrg = uid ? orgs.find((o) => o.ownerId === uid) : undefined;

  const value: Store = {
    session, authReady, ready, profile, isAdmin, events, orgs, savedEvents, followedOrgs,
    openEventId, openEvent, openOrgId, openOrg, refresh, myOrg, approvedOrgs, approvedEvents,
    followingEvents: approvedEvents.filter((e) => followedOrgs.includes(e.orgId) || savedEvents.includes(e.id)),
    pendingEvents: events.filter((e) => e.status === 'pending'),
    pendingOrgs: orgs.filter((o) => o.status === 'pending'),
    recs: profile.onboarded ? recommend(profile, approvedEvents, approvedOrgs) : [],

    signIn: async (email, password) => {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      return error?.message ?? null;
    },
    signUp: async (email, password) => {
      const { data, error } = await supabase.auth.signUp({ email, password });
      if (error) return error.message;
      if (!data.session) return 'Check your email to confirm your account, then sign in.';
      return null;
    },
    signOut: async () => { openEvent(null); openOrg(null); await supabase.auth.signOut(); },

    toggleSaved: async (id) => {
      if (!uid) return;
      const on = savedEvents.includes(id);
      setSaved((s) => (on ? s.filter((x) => x !== id) : [...s, id]));
      setEvents(bump(id, on ? -1 : 1));
      const { error } = on
        ? await supabase.from('saved_events').delete().match({ user_id: uid, event_id: id })
        : await supabase.from('saved_events').insert({ user_id: uid, event_id: id });
      if (error) refresh();
    },
    toggleFollow: async (id) => {
      if (!uid) return;
      const on = followedOrgs.includes(id);
      setFollowed((s) => (on ? s.filter((x) => x !== id) : [...s, id]));
      setOrgs(bump(id, on ? -1 : 1));
      const { error } = on
        ? await supabase.from('follows').delete().match({ user_id: uid, org_id: id })
        : await supabase.from('follows').insert({ user_id: uid, org_id: id });
      if (error) refresh();
    },

    saveProfile: async (p) => {
      if (!uid) return;
      setProfile({ ...p, onboarded: true });
      await supabase.from('profiles').update({
        name: p.name, email: p.email, major: p.major, age: p.age, bio: p.bio,
        interests: p.interests, onboarded: true,
      }).eq('id', uid);
    },

    // --- clubs & businesses ---
    registerOrg: async (o) => {
      if (!uid) return 'Not signed in';
      const { data, error } = await supabase.from('organizations')
        .insert({ ...orgRow(o), owner_id: uid, status: 'pending' }).select('id').single();
      if (error) return error.code === '23505' ? 'This account already has a club or business.' : error.message;
      // Email the admin. If email isn't set up, the registration still shows in the admin's Review queue.
      supabase.functions.invoke('notify-admin', { body: { org_id: data.id } }).catch(() => {});
      await refresh();
      return null;
    },
    updateOrg: (id, o) => write(supabase.from('organizations').update(orgRow(o)).eq('id', id)),
    deleteOrg: (id) => write(supabase.from('organizations').delete().eq('id', id)),

    postEvent: async (e) => {
      if (!uid || !myOrg) return 'Only approved clubs and businesses can post events.';
      return write(supabase.from('events').insert({
        ...eventRow(e), org_id: myOrg.id, status: 'approved', submitted_by: uid,
      }));
    },
    updateEvent: (id, e) => write(supabase.from('events').update(eventRow(e)).eq('id', id)),
    deleteEvent: (id) => write(supabase.from('events').delete().eq('id', id)),

    // --- admin ---
    reviewOrg: (id, status) => write(supabase.rpc('review_org', { org: id, new_status: status })),
    reviewEvent: async (id, status) => {
      await supabase.from('events').update({ status }).eq('id', id);
      refresh();
    },
  };

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
