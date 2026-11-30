export type Category =
  | 'Academic' | 'Arts' | 'Athletics & Rec' | 'Career & Networking' | 'Community Service'
  | 'Cultural' | 'Food' | 'Music' | 'Social' | 'Tech' | 'Wellness';

export const CATEGORIES: Category[] = [
  'Academic', 'Arts', 'Athletics & Rec', 'Career & Networking', 'Community Service',
  'Cultural', 'Food', 'Music', 'Social', 'Tech', 'Wellness',
];

export const MAJORS = [
  'Economics', 'Commerce', 'Computer Science', 'Engineering', 'Biology',
  'Politics', 'English', 'Psychology', 'Other',
];

export type OrgType = 'club' | 'business';
export type OrgStatus = 'pending' | 'approved' | 'rejected';

// "Organizations" + "Businesses" tables. ownerId is the club/business account that runs it.
export interface Org {
  id: string;
  name: string;
  type: OrgType;
  category: Category;
  description: string;
  email: string;
  website: string;
  ownerId?: string;
  status: OrgStatus;
  followers: number;
}

// What a club/business fills in to register or edit its profile.
export type OrgInput = Pick<Org, 'name' | 'type' | 'category' | 'description' | 'email' | 'website'>;

export type EventStatus = 'pending' | 'approved' | 'rejected';

// "Events" + "Event Submissions" tables (status drives the approval workflow)
export interface AppEvent {
  id: string;
  name: string;
  date: string; // YYYY-MM-DD
  time: string; // e.g. "6:00 PM"
  location: string;
  description: string;
  cost: string; // "Free" or "$5"
  registrationLink?: string;
  category: Category;
  orgId: string;
  status: EventStatus;
  popularMajors?: string[];
  followers: number;
}

// What a club/business fills in to post or edit an event.
export type EventInput = Pick<AppEvent, 'name' | 'date' | 'time' | 'location' | 'description' | 'cost' | 'registrationLink' | 'category'>;

// "Users" table + onboarding survey responses
export interface Profile {
  name: string;
  email: string;
  major: string;
  age: string;
  bio: string;
  interests: Category[];
  onboarded: boolean;
}
