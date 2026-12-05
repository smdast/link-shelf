export function Icon({ name, size = 20 }) {
  const paths = {
    link: 'M10 13a4 4 0 0 0 5.7.3l3.6-3.6a4 4 0 1 0-5.7-5.7l-2.1 2.1m2.5 4.9a4 4 0 0 0-5.7-.3l-3.6 3.6a4 4 0 1 0 5.7 5.7l2.1-2.1',
    plus: 'M12 5v14M5 12h14',
    open: 'M7 17 17 7M7 7h10v10',
    edit: 'M13.5 6.5l4 4M4 20l4.6-.9L20 7.7a1.6 1.6 0 0 0 0-2.3l-1.4-1.4a1.6 1.6 0 0 0-2.3 0L4.9 15.4 4 20Z',
    trash: 'M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v5m4-5v5',
    stack: 'M3 7l9-4 9 4-9 4-9-4Zm0 5 9 4 9-4M3 17l9 4 9-4',
    folder: 'M3 7V5a1 1 0 0 1 1-1h5l2 3h9a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V7Z',
    layout: 'M4 4h16v16H4zM4 10h16M10 4v16M15 4v16',
    check: 'm5 12 4 4L19 6',
    folderPlus: 'M3 7V5a1 1 0 0 1 1-1h5l2 3h9a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V7Zm9 3v7m-3.5-3.5h7',
  };

  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d={paths[name]} />
    </svg>
  );
}
