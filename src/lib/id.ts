/** An id made with a form, before it is submitted, so tapping twice records once. */
export const newId = (prefix: string) => `${prefix}:${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
