/** Migrations are bundled as text by babel-plugin-inline-import. */
declare module '*.sql' {
  const query: string;
  export default query;
}
