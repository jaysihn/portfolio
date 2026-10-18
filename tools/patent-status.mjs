// Count Scholar patent records, including applications, together.
export function isPatent(venue = "") {
  return /\bpatent\b/i.test(venue);
}

export function patentCount(publications) {
  return publications.filter((publication) => isPatent(publication.venue)).length;
}
