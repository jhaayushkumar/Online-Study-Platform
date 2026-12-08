export const categorySlug = (name = '') => name
  .trim()
  .toLowerCase()
  .replace(/&/g, '-and-')
  .replace(/\+/g, '-plus')
  .replace(/#/g, '-sharp')
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-+|-+$/g, '')
  .replace(/-+/g, '-');
