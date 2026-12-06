const paths = {
  view: "M2.1 12s3.6-6 9.9-6 9.9 6 9.9 6-3.6 6-9.9 6-9.9-6-9.9-6Z M14.5 12a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z",
  edit: "m14 6 4 4 M4 20l1-5L16.5 3.5a2.8 2.8 0 0 1 4 4L9 19l-5 1Z",
  deactivate: "M13 20H4v-2a5 5 0 0 1 5-5h3 M14 6.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0Z M16 16h6",
  restore: "M13 20H4v-2a5 5 0 0 1 5-5h3 M14 6.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0Z M16 16h6m-3-3v6",
  cancel: "M8 8l8 8m0-8-8 8 M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z",
};

export default function RowActionIcon({ kind }: { kind: keyof typeof paths }) {
  return (
    <svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <path d={paths[kind]} />
    </svg>
  );
}
