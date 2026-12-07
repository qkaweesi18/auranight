import { ChecklistItem } from '../types/note';

export interface NoteTemplate {
  id: string;
  label: string;
  title: string;
  category: string;
  tags: string[];
  color?: string;
  htmlContent: string;
  plainText: string;
  checklists: Omit<ChecklistItem, 'id'>[];
}

export const ORIGINAL_POEM_TEMPLATE: NoteTemplate = {
  id: 'poem-after-rain',
  label: 'Original Poem',
  title: 'After the Rain Clears',
  category: 'Personal',
  tags: ['Poem', 'Writing'],
  color: '#f43f5e',
  plainText: `Streetlamps pool across the quiet lane,
silver rivers ribboning the stone,
while thunder packs its heavy trunks of rain
and leaves the windowsill to me alone.

A kettle hums a small, unsteady tune,
the clock ticks slower once the rush is gone;
I fold the hurried hours of afternoon
and save a single page to build upon.

No noise can rush an ink-mark on the screen,
no static blurs the margin where I start—
just steady lines for everything I've seen,
and room enough to keep what moves the heart.

So let tomorrow knock when morning wakes,
with brighter skies and errands to be done;
tonight is mine for quiet thoughts it takes
to turn a passing moment into one.`,
  htmlContent: `<h2>After the Rain Clears</h2>
<p><em>An original poem</em></p>
<blockquote>
<p>Streetlamps pool across the quiet lane,<br/>
silver rivers ribboning the stone,<br/>
while thunder packs its heavy trunks of rain<br/>
and leaves the windowsill to me alone.</p>
<p>A kettle hums a small, unsteady tune,<br/>
the clock ticks slower once the rush is gone;<br/>
I fold the hurried hours of afternoon<br/>
and save a single page to build upon.</p>
<p>No noise can rush an ink-mark on the screen,<br/>
no static blurs the margin where I start—<br/>
just steady lines for everything I've seen,<br/>
and room enough to keep what moves the heart.</p>
<p>So let tomorrow knock when morning wakes,<br/>
with brighter skies and errands to be done;<br/>
tonight is mine for quiet thoughts it takes<br/>
to turn a passing moment into one.</p>
</blockquote>`,
  checklists: [],
};

export const NOTE_TEMPLATES: NoteTemplate[] = [
  ORIGINAL_POEM_TEMPLATE,
  {
    id: 'meeting-notes',
    label: 'Meeting Notes',
    title: 'Meeting Notes & Action Plan',
    category: 'Work & Docs',
    tags: ['Meeting', 'Work'],
    color: '#3b82f6',
    plainText: 'Agenda, key decisions, and follow-up tasks captured offline.',
    htmlContent: `<h3>Agenda</h3><ul><li>Project milestones &amp; blockers</li><li>Timeline alignment</li></ul><h3>Key Decisions</h3><p>Record agreed owners and next review date here.</p>`,
    checklists: [
      { text: 'Share summary notes with team', completed: false },
      { text: 'Schedule follow-up check-in', completed: false },
    ],
  },
  {
    id: 'daily-journal',
    label: 'Daily Reflection',
    title: `Daily Reflection — ${new Date().toLocaleDateString([], { month: 'short', day: 'numeric' })}`,
    category: 'Personal',
    tags: ['Journal', 'Focus'],
    color: '#f59e0b',
    plainText: 'Top priority for today, highlights worth remembering, and evening wrap-up.',
    htmlContent: `<h3>Today's Main Focus</h3><p>Write one meaningful thing to finish today.</p><h3>Notable Highlight</h3><p>Capture a small win, idea, or observation.</p>`,
    checklists: [
      { text: 'Complete top priority before noon', completed: false },
      { text: 'Take a 15-minute screen break', completed: false },
    ],
  },
  {
    id: 'reading-notes',
    label: 'Book & Study Note',
    title: 'Study & Key Takeaways',
    category: 'Ideas',
    tags: ['Study', 'Summary'],
    color: '#8b5cf6',
    plainText: 'Core thesis, memorable quotes, and questions to revisit.',
    htmlContent: `<h3>Core Idea</h3><p>Summarize the main concept in two sentences.</p><h3>Standout Quote</h3><blockquote><p>Paste or write a line worth revisiting.</p></blockquote>`,
    checklists: [
      { text: 'Review highlights next week', completed: false },
    ],
  },
];
