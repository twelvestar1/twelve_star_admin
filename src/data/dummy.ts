import type { AuthUser } from '../lib/auth'
import type { UserRole } from '../lib/roles'

export type DummyProject = {
  id: string
  title: string
  company: string
  field: string
  description: string
  deliverables: string
  isPaid: boolean
  compensation?: string
  deadlineLabel: string
  labels: string[]
  status: 'open' | 'full'
}

export type DummyParticipation = {
  id: string
  projectId: string
  title: string
  company: string
  status:
    | 'awaiting_parent'
    | 'in_progress'
    | 'submitted'
    | 'reviewed'
    | 'completed'
  parentApprovalStatus: 'pending' | 'approved' | 'not_required' | 'declined'
  nextAction: string
}

export type DummyParentRequest = {
  id: string
  childName: string
  title: string
  company: string
  isPaid: boolean
  compensation?: string
  deadlineLabel: string
  description: string
}

export type DummySubmission = {
  id: string
  projectTitle: string
  studentUsername: string
  studentDisplayName: string
  submittedAtLabel: string
  text: string
  link?: string
  reviewed: boolean
}

export type DummySurveyQuestion = {
  id: string
  position: number
  text: string
  options: string[]
  version: number
}

export const DUMMY_USERS: Record<
  'student' | 'parent' | 'company' | 'admin',
  AuthUser
> = {
  student: {
    id: 'dummy-student',
    username: 'alex_star',
    email: 'alex@example.com',
    role: 'student',
    status: 'active',
    emailVerifiedAt: new Date().toISOString(),
  },
  parent: {
    id: 'dummy-parent',
    username: 'jordan_parent',
    email: 'jordan@example.com',
    role: 'parent',
    status: 'active',
    emailVerifiedAt: new Date().toISOString(),
  },
  company: {
    id: 'dummy-company',
    username: 'northline',
    email: 'hello@northline.example',
    role: 'company',
    status: 'active',
    emailVerifiedAt: new Date().toISOString(),
  },
  admin: {
    id: 'dummy-admin',
    username: 'admin',
    email: 'admin@7star.local',
    role: 'admin',
    status: 'active',
    emailVerifiedAt: new Date().toISOString(),
  },
}

export const DUMMY_PROJECTS: DummyProject[] = [
  {
    id: 'p1',
    title: 'Junior UX research assistant',
    company: 'Northline Digital',
    field: 'Design',
    description:
      'Help run lightweight user interviews and summarise findings for a product team. You work with a mentor asynchronously — no free-form messaging with the company.',
    deliverables:
      'Interview notes (3 participants) + one-page findings summary.',
    isPaid: true,
    compensation: '£80',
    deadlineLabel: '30 days from start',
    labels: ['UX', 'Research', 'Remote'],
    status: 'open',
  },
  {
    id: 'p2',
    title: 'STEM outreach workshop helper',
    company: 'Rivercity Science Hub',
    field: 'Science',
    description:
      'Support a weekend workshop for younger students. Prepare materials, welcome guests, and write a short reflection.',
    deliverables: 'Workshop reflection (400 words) + photo log (optional).',
    isPaid: false,
    deadlineLabel: '14 days from start',
    labels: ['STEM', 'Community'],
    status: 'open',
  },
  {
    id: 'p3',
    title: 'Social media plan for charity week',
    company: 'Bright Path Foundation',
    field: 'Media',
    description:
      'Draft a five-post content calendar for a fundraising week, with captions and suggested visuals.',
    deliverables: 'Content calendar table + 2 sample captions.',
    isPaid: true,
    compensation: '£60',
    deadlineLabel: '21 days from start',
    labels: ['Media', 'Copywriting'],
    status: 'open',
  },
  {
    id: 'p4',
    title: 'Simple landing page wireframe',
    company: 'Acme Careers',
    field: 'Technology',
    description:
      'Wireframe a mobile-first landing page for a student club. Focus on clarity and next actions.',
    deliverables: '3 screens + short notes on the user flow.',
    isPaid: false,
    deadlineLabel: '10 days from start',
    labels: ['Product', 'Wireframe'],
    status: 'open',
  },
]

export const DUMMY_PARTICIPATIONS: DummyParticipation[] = [
  {
    id: 'part-1',
    projectId: 'p1',
    title: 'Junior UX research assistant',
    company: 'Northline Digital',
    status: 'awaiting_parent',
    parentApprovalStatus: 'pending',
    nextAction: 'Waiting for your parent to approve this project.',
  },
  {
    id: 'part-2',
    projectId: 'p4',
    title: 'Simple landing page wireframe',
    company: 'Acme Careers',
    status: 'in_progress',
    parentApprovalStatus: 'approved',
    nextAction: 'Submit your work before the deadline.',
  },
]

export const DUMMY_SUGGESTIONS = [
  {
    projectId: 'p1',
    title: 'Junior UX research assistant',
    reason: 'Matches your interest in Design and team projects.',
    score: 8,
  },
  {
    projectId: 'p4',
    title: 'Simple landing page wireframe',
    reason: 'Fits Technology and portfolio-building goals.',
    score: 6,
  },
  {
    projectId: 'p3',
    title: 'Social media plan for charity week',
    reason: 'Good match for Media and creative writing.',
    score: 5,
  },
]

export const DUMMY_SURVEY_QUESTIONS: DummySurveyQuestion[] = [
  {
    id: 'q1',
    position: 1,
    version: 1,
    text: 'Which area interests you most?',
    options: ['Design', 'Technology', 'Business', 'Media', 'Healthcare', 'Science'],
  },
  {
    id: 'q2',
    position: 2,
    version: 1,
    text: 'How do you like to work?',
    options: ['Solo deep work', 'Team projects', 'Client-facing', 'Research'],
  },
  {
    id: 'q3',
    position: 3,
    version: 1,
    text: 'What outcome do you want from a project?',
    options: ['Portfolio piece', 'Skill practice', 'Paid experience', 'Mentorship'],
  },
]

export const DUMMY_PARENT_CHILDREN = [
  {
    id: 'dummy-student',
    displayName: 'Alex',
    username: 'alex_star',
    pendingApprovals: 1,
    activeProjects: 1,
  },
]

export const DUMMY_PARENT_REQUESTS: DummyParentRequest[] = [
  {
    id: 'part-1',
    childName: 'Alex',
    title: 'Junior UX research assistant',
    company: 'Northline Digital',
    isPaid: true,
    compensation: '£80',
    deadlineLabel: '30 days from start',
    description:
      'Help run lightweight user interviews and summarise findings. Paid project with async mentor support.',
  },
]

export const DUMMY_COMPANY_PROJECTS = [
  {
    id: 'p1',
    title: 'Junior UX research assistant',
    status: 'published' as const,
    submissionsWaiting: 1,
  },
  {
    id: 'p5',
    title: 'Brand moodboard for spring campaign',
    status: 'draft' as const,
    submissionsWaiting: 0,
  },
]

export const DUMMY_SUBMISSIONS: DummySubmission[] = [
  {
    id: 'sub-1',
    projectTitle: 'Junior UX research assistant',
    studentUsername: 'alex_star',
    studentDisplayName: 'Alex',
    submittedAtLabel: '2 days ago',
    text: 'I interviewed three classmates about how they discover careers online. Key finding: trust signals matter more than flashy design.',
    link: 'https://example.com/notes',
    reviewed: false,
  },
]

export const DUMMY_ADMIN_USERS = [
  {
    id: '1',
    username: 'alex_star',
    email: 'alex@example.com',
    role: 'student' as UserRole,
    status: 'active',
  },
  {
    id: '2',
    username: 'jordan_parent',
    email: 'jordan@example.com',
    role: 'parent' as UserRole,
    status: 'active',
  },
  {
    id: '3',
    username: 'northline',
    email: 'hello@northline.example',
    role: 'company' as UserRole,
    status: 'active',
  },
]

export const DUMMY_ADMIN_COMPANIES = [
  {
    id: 'dummy-company',
    companyName: 'Northline Digital',
    verificationStatus: 'approved' as const,
    email: 'hello@northline.example',
  },
  {
    id: 'c2',
    companyName: 'Bright Path Foundation',
    verificationStatus: 'pending' as const,
    email: 'ops@brightpath.example',
  },
]

export function getDummyProject(id: string | undefined) {
  return DUMMY_PROJECTS.find((p) => p.id === id) ?? DUMMY_PROJECTS[0]
}

export function getDummySubmission(id: string | undefined) {
  return DUMMY_SUBMISSIONS.find((s) => s.id === id) ?? DUMMY_SUBMISSIONS[0]
}
