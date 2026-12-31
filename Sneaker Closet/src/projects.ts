export type Project = {
  // Used in the address: #projects/<id>
  id: string
  name: string
  // The picture on the desktop, square, from public/.
  icon: string
  // One or two sentences.
  description: string
  // What you did, in a sentence or two.
  contribution: string
  // What it is built with. Optional.
  tools?: string[]
  // Screenshots, 16:10. The first one is also the thumbnail in the sidebar.
  // A recorded walkthrough goes in video and shows its picture until it plays.
  previews: { src: string; alt: string; caption: string; video?: string }[]
}

// The showcase on the monitor opens with the first project. From the second one
// on it has a sidebar to choose from. To add a project, copy an entry and give
// it its own id. Projects have no links on purpose: Lead Finder is private.
export const projects: Project[] = [
  {
    id: 'lead-finder',
    name: 'Lead Finder',
    icon: '/projects/lead-finder.png',
    description:
      'A Windows app that brings networking, recruiting and outreach together, from club applications to interview prep. Conversation notes feed a searchable knowledge web.',
    contribution:
      'An independent project: I developed the AI-assisted app, built its analytics dashboard, and added workflows for outreach and follow-ups.',
    tools: ['Node.js', 'JavaScript', 'SQLite'],
    previews: [
      {
        src: '/projects/lead-finder-pipeline.webp',
        alt: 'A list of finance internships with their deadlines, pay and review status',
        caption: 'Internship Pipeline',
      },
      {
        src: '/projects/lead-finder-outreach.webp',
        alt: 'A list of firms to contact, with their priority and a button that drafts a message',
        caption: 'Firm Outreach',
      },
    ],
  },
]

export function currentProject() {
  return projects.find(({ id }) => location.hash === '#projects/' + id)
}
