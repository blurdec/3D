/* What Vite makes of these, for the Worker's own settings, which do not know Vite. */
declare module '*.html?raw' { const text: string; export default text; }
interface ImportMeta { readonly env: { readonly DEV: boolean } }
