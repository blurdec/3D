/* Who may do what in the office. The server asks this before every call, and the page to know what to show. */
/** `mod` looks after the people, `editor` after what is on the site, and `owner` after all of it. */
export type Role = 'mod' | 'editor' | 'owner';
/** `site`: notices, festivals, prices and switches. `voice`: what people report and send in. `care`: numbers and errors. `people`: accounts and roles. `book`: who did what. `gifts`: shells and presents, which only an owner hands out. */
export type Right = 'site' | 'voice' | 'care' | 'people' | 'book' | 'gifts';
const RIGHTS: Readonly<Record<Role, readonly Right[]>> = {
  // Whoever talks with people changes nothing on the site, and whoever writes for the site does not read what people sent in.
  mod: ['voice'],
  editor: ['site', 'care', 'book'],
  owner: ['site', 'voice', 'care', 'people', 'book', 'gifts'],
};
export const isRole = (v: unknown): v is Role => typeof v === 'string' && Object.hasOwn(RIGHTS, v);
export const may = (role: string, right: Right): boolean => isRole(role) && RIGHTS[role].includes(right);
