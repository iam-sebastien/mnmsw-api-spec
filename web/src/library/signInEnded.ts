/**
 * The window event that says the sign-in this page held has ended (a token that can no longer be renewed, or one the server refused). It is a
 * leaf module, with no imports, so that the part of the page that shows the wall can listen for it without leaning on the sign-in code.
 */
export const SIGN_IN_ENDED = "bashdojo:sign-in-ended";
