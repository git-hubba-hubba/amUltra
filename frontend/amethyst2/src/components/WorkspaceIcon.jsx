const paths = {
  clock: ['M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0', 'M12 6v6l4 2'],
  blocked: ['M9 3h6l6 6v6l-6 6H9l-6-6V9Z', 'M12 7v6m0 4h.01'],
  taskFlow: ['M6 3v3m0 4v4m0 4v3', 'M18 6v4a6 6 0 0 1-6 6H8', 'M4 8a2 2 0 1 0 4 0a2 2 0 1 0-4 0', 'M4 16a2 2 0 1 0 4 0a2 2 0 1 0-4 0', 'M16 4a2 2 0 1 0 4 0a2 2 0 1 0-4 0'],
  meetings: ['M4 3h16v18H4z', 'M8 7h8M8 11h8M8 15h5'],
  overview: ['M3 3h7v7H3z', 'M14 3h7v7h-7z', 'M3 14h7v7H3z', 'M14 14h7v7h-7z'],
  tasks: ['M9 5h11M9 12h11M9 19h11', 'm3 5 1 1 2-2m-3 8 1 1 2-2m-3 8 1 1 2-2'],
  projects: ['M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z', 'M3 10h18'],
  calendar: ['M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z', 'M7 3v4m10-4v4M3 10h18M7 14h2m4 0h2m-8 3h2'],
  tracker: ['M4 3h16v18H4z', 'M4 9h16M4 15h16M10 3v18'],
  roadmap: ['M5 20v-5a3 3 0 0 1 3-3h8a3 3 0 0 0 3-3V4', 'm15 7 4-4 4 4', 'M3 20h4'],
  cinemas: ['M8 4H5a2 2 0 0 0-2 2v14h16V6a2 2 0 0 0-2-2h-3', 'M8 2h6v5H8z', 'm7 13 3 3 5-5'],
  fileUploader: ['M5 14v6h14v-6', 'M12 16V3m-5 5 5-5 5 5'],
  jade: ['m12 2 9 6v8l-9 6-9-6V8Z', 'm3 8 9 5 9-5M12 13v9M12 2v11'],
  members: ['M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2', 'M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z', 'M17 3a4 4 0 0 1 0 8m2 4a4 4 0 0 1 3 4v2'],
  profile: ['M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z', 'M4 21v-2a5 5 0 0 1 5-5h6a5 5 0 0 1 5 5v2'],
  search: ['M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z', 'm15 15 6 6'],
};

export default function WorkspaceIcon({ name, className = '' }) {
  return <svg className={`workspace-icon ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    {(paths[name] || paths.overview).map((d, index) => <path key={index} d={d} />)}
  </svg>;
}
